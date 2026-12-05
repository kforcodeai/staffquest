import {execFile, spawn} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as sleep} from 'node:timers/promises';
import {promisify} from 'node:util';

const variant = process.argv[2] ?? 'a';
if (!['a', 'b'].includes(variant) || process.argv.length > 3) {
  console.error('Usage: node checkout-lab.mjs [a|b]');
  process.exit(1);
}

const execute = promisify(execFile);
try {
  await Promise.all(['redis-server', 'redis-cli'].map(binary => execute(binary, ['--version'])));
} catch {
  console.error('Install Redis 7 or newer and place redis-server and redis-cli on your PATH.');
  process.exit(1);
}

// A private Unix socket keeps this Redis instance separate from other services.
const directory = await mkdtemp('/tmp/sq-checkout-');
const socket = join(directory, 'redis.sock');
const redis = spawn('redis-server', [
  '--port', '0', '--unixsocket', socket, '--unixsocketperm', '700',
  '--dir', directory, '--save', '', '--appendonly', 'no', '--maxmemory-policy', 'noeviction'
], {stdio: ['ignore', 'pipe', 'pipe']});
let redisError = '';
redis.on('error', error => { redisError = error.message; });
redis.stderr.on('data', chunk => { redisError = (redisError + chunk).slice(-2000); });
redis.stdout.on('data', chunk => { redisError = (redisError + chunk).slice(-2000); });

async function redisCommand(...args) {
  const {stdout} = await execute('redis-cli', ['-e', '--raw', '-s', socket, ...args], {timeout: 800});
  return stdout.trim();
}

const counters = {checkout_requests_total: 0, orders_created_total: 0, redis_write_rejected_total: 0, redis_unavailable_total: 0};

function reply(response, status, body) {
  response.writeHead(status, {'content-type': 'application/json', 'cache-control': 'no-store'});
  response.end(JSON.stringify(body));
}

async function checkout(request, response) {
  counters.checkout_requests_total++;
  const requestId = randomUUID();
  response.setHeader('x-request-id', requestId);
  const key = request.headers['idempotency-key'];
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(key)) {
    return reply(response, 400, {error: 'missing_or_invalid_idempotency_key'});
  }

  let bytes = 0;
  const chunks = [];
  for await (const chunk of request.iterator({destroyOnReturn: false})) {
    bytes += chunk.length;
    if (bytes > 4096) return reply(response, 413, {error: 'body_too_large'});
    chunks.push(chunk);
  }
  let sku;
  try {
    sku = JSON.parse(Buffer.concat(chunks).toString())?.sku;
  } catch {
    return reply(response, 400, {error: 'invalid_json'});
  }
  if (typeof sku !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(sku)) {
    return reply(response, 400, {error: 'missing_or_invalid_sku'});
  }

  // The single Redis write is the only simulated order side effect.
  const redisKey = 'orders:demo:' + key;
  const fingerprint = createHash('sha256').update(sku).digest('hex');
  try {
    let stored = await redisCommand('GET', redisKey);
    if (!stored) {
      const order = {orderId: randomUUID(), sku, fingerprint};
      if (await redisCommand('SET', redisKey, JSON.stringify(order), 'NX') === 'OK') {
        counters.orders_created_total++;
        return reply(response, 201, {orderId: order.orderId, sku});
      }
      stored = await redisCommand('GET', redisKey);
    }
    const order = JSON.parse(stored);
    if (order.fingerprint !== fingerprint) return reply(response, 409, {error: 'idempotency_key_conflict'});
    return reply(response, 200, {orderId: order.orderId, sku});
  } catch (error) {
    const message = String(error.stderr || error.stdout || error.message).trim();
    const rejected = /OOM/i.test(message);
    counters[rejected ? 'redis_write_rejected_total' : 'redis_unavailable_total']++;
    console.error(JSON.stringify({requestId, component: 'redis', operation: 'checkout', detail: error.killed ? 'dependency deadline exceeded' : message}));
    return reply(response, 503, {error: 'checkout_temporarily_unavailable', requestId});
  }
}

const api = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/healthz') return reply(response, 200, {process: 'up'});
  if (request.method === 'GET' && request.url === '/metrics') {
    response.writeHead(200, {'content-type': 'text/plain; charset=utf-8'});
    return response.end(Object.entries(counters).map(([metric, value]) => metric + ' ' + value).join('\n') + '\n');
  }
  if (request.method === 'POST' && request.url === '/checkout') {
    checkout(request, response).catch(error => {
      console.error(error);
      if (!response.headersSent && !response.destroyed) reply(response, 500, {error: 'unexpected_failure'});
    });
    return;
  }
  reply(response, 404, {error: 'unknown_route'});
});

let consoleInput;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  consoleInput?.close();
  process.stdin.pause();
  api.close();
  api.closeAllConnections();
  if (redis.pid && redis.exitCode === null && redis.signalCode === null) {
    const exited = once(redis, 'exit');
    redis.kill('SIGCONT');
    redis.kill('SIGTERM');
    const deadline = setTimeout(() => redis.kill('SIGKILL'), 1500);
    await exited;
    clearTimeout(deadline);
  }
  await rm(directory, {recursive: true, force: true});
}

async function waitForRedis() {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (redis.exitCode !== null || !redis.pid) break;
    try {
      if (await redisCommand('PING') === 'PONG') return;
    } catch {
      await sleep(50);
    }
  }
  throw Error('Lab Redis did not start. ' + redisError.trim());
}

async function inject() {
  if (variant === 'b') {
    if (!redis.kill('SIGSTOP')) throw Error('Lab dependency has already exited.');
  } else {
    const fixture = 'x'.repeat(32768);
    for (let index = 0; index < 32; index++) {
      await redisCommand('SET', 'cache:warm:' + index, fixture, 'EX', '3600');
    }
    const used = Number((await redisCommand('INFO', 'memory')).match(/^used_memory:(\d+)/m)?.[1]);
    if (!Number.isSafeInteger(used)) throw Error('Redis did not expose used_memory.');
    await redisCommand('CONFIG', 'SET', 'maxmemory', String(used - 512 * 1024));
  }
  console.log('Incident injected. Try a fresh checkout key.');
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  await waitForRedis();
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  console.log('Copy these lines into a second terminal:');
  console.log('export BASE=http://127.0.0.1:' + api.address().port);
  console.log('export REDIS_SOCKET=' + socket);
  console.log('export LAB_REDIS_PID=' + redis.pid);
  console.log('Capture a baseline. Press Enter here to inject the incident, or Ctrl+C when finished.');
  consoleInput = createInterface({input: process.stdin});
  consoleInput.once('line', () => {
    inject().catch(async error => {
      console.error(error.message);
      process.exitCode = 1;
      await stop();
    });
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
  await stop();
}
