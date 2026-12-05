import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

function redisInstalled() {
  try {
    for (const command of ['redis-server', 'redis-cli']) execFileSync(command, ['--version']);
    return process.platform !== 'win32';
  } catch {
    return false;
  }
}

test('real checkout lab contains both faults and preserves order correctness through recovery',
  {skip: !redisInstalled(), timeout: 20000}, async () => {
    const script = fileURLToPath(new URL('./dist/labs/checkout-lab.mjs', import.meta.url));
    for (const variant of ['a', 'b']) {
      const lab = spawn(process.execPath, [script, variant]);
      const exited = once(lab, 'exit');
      lab.stdin.on('error', () => {});
      let output = '';
      let errors = '';
      lab.stdout.on('data', chunk => { output += chunk; });
      lab.stderr.on('data', chunk => { errors += chunk; });
      async function waitFor(message) {
        for (let i = 0; i < 200 && !output.includes(message) && lab.exitCode === null; i++) {
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        assert.ok(output.includes(message), errors || output);
      }

      let socket;
      try {
        await waitFor('Ctrl+C');
        const base = output.match(/export BASE=(\S+)/)[1];
        socket = output.match(/export REDIS_SOCKET=(\S+)/)[1];
        const pid = Number(output.match(/export LAB_REDIS_PID=(\d+)/)[1]);
        async function checkout(key, sku = 'mug') {
          const response = await fetch(base + '/checkout', {
            method: 'POST',
            headers: {'idempotency-key': key, 'content-type': 'application/json'},
            body: JSON.stringify({sku}),
            signal: AbortSignal.timeout(3000)
          });
          return {status: response.status, body: await response.json()};
        }

        const original = await checkout('baseline');
        assert.equal(original.status, 201);
        assert.deepEqual(await checkout('baseline'), {status: 200, body: original.body});
        assert.equal((await checkout('baseline', 'different')).status, 409);
        lab.stdin.write('\n');
        await waitFor('Incident injected');

        assert.equal((await fetch(base + '/healthz')).status, 200);
        const failed = await checkout('during-incident');
        assert.equal(failed.status, 503);
        assert.ok(failed.body.requestId);
        const metrics = await (await fetch(base + '/metrics')).text();
        if (variant === 'a') {
          assert.match(metrics, /redis_write_rejected_total 1/);
          assert.deepEqual(await checkout('baseline'), {status: 200, body: original.body});
          const disposable = Array.from({length: 24}, (_, i) => 'cache:warm:' + i);
          execFileSync('redis-cli', ['-e', '-s', socket, 'DEL', ...disposable], {timeout: 2000});
        } else {
          assert.match(metrics, /redis_unavailable_total 1/);
          assert.equal((await checkout('baseline')).status, 503);
          process.kill(pid, 'SIGCONT');
        }

        const concurrent = await Promise.all(Array.from({length: 4}, () => checkout('during-incident')));
        assert.deepEqual(concurrent.map(result => result.status).sort(), [200, 200, 200, 201]);
        assert.ok(concurrent.every(result => result.body.orderId === concurrent[0].body.orderId));
        assert.deepEqual(await checkout('baseline'), {status: 200, body: original.body});
        assert.match(await (await fetch(base + '/metrics')).text(), /orders_created_total 2/);
      } finally {
        lab.kill('SIGTERM');
        await exited;
      }
      assert.ok(!existsSync(socket), 'lab removed its temporary Redis socket');
    }
  });
