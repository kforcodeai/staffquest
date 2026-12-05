// Local lab. Use a fresh directory per run. Each database stands on its own.
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const [directory, command, ...args] = process.argv.slice(2);
const validId = value => /^[a-z0-9][a-z0-9-]{0,39}$/.test(value ?? '');
const flags = new Set(['--stop-after-effect', '--allow-duplicate']);
const validate = {
  accept: () => validId(args[0]) && (args.length === 1 || (args.length === 2 && args[1] === '--stop-before-commit')),
  work: () => args.every(flag => flags.has(flag)) && new Set(args).size === args.length,
  inspect: () => args.length === 0,
  verify: () => args.length === 1 && validId(args[0]),
};
const valid = directory && Object.hasOwn(validate, command) && validate[command]();
if (!valid) {
  console.error('Usage: node order-worker.mjs DIRECTORY accept ORDER [--stop-before-commit] | work [--stop-after-effect] [--allow-duplicate] | inspect | verify ORDER');
  process.exit(2);
}

mkdirSync(directory, {recursive: true});
const orders = new DatabaseSync(join(directory, 'orders.db'));
const provider = new DatabaseSync(join(directory, 'receipts.db'));
orders.exec(`
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS outbox (
    order_id TEXT PRIMARY KEY REFERENCES orders(id),
    acknowledged INTEGER NOT NULL DEFAULT 0
  );
`);
provider.exec(`
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS receipts (
    delivery_key TEXT PRIMARY KEY,
    order_id TEXT NOT NULL
  );
`);

function interrupted(message) {
  process.stderr.write(message + '\n', () => process.exit(75));
}

function accept(id) {
  orders.exec('BEGIN IMMEDIATE');
  orders.prepare('INSERT INTO orders (id) VALUES (?) ON CONFLICT(id) DO NOTHING').run(id);
  orders.prepare('INSERT INTO outbox (order_id) VALUES (?) ON CONFLICT(order_id) DO NOTHING').run(id);
  if (args.includes('--stop-before-commit')) {
    interrupted('Process stopped before order and outbox commit.');
    return;
  }
  orders.exec('COMMIT');
  console.log(JSON.stringify({order: id, accepted: true}));
}

function work() {
  const task = orders.prepare('SELECT order_id FROM outbox WHERE acknowledged = 0 ORDER BY order_id LIMIT 1').get();
  if (!task) {
    console.log(JSON.stringify({pending: false}));
    return;
  }
  const id = task.order_id;
  // The broken variant reissues a provider call with a fresh identity on every attempt.
  const deliveryKey = args.includes('--allow-duplicate') ? randomUUID() : id;
  const effect = provider.prepare(`
    INSERT INTO receipts (delivery_key, order_id) VALUES (?, ?)
    ON CONFLICT(delivery_key) DO NOTHING
  `).run(deliveryKey, id);
  if (args.includes('--stop-after-effect')) {
    interrupted('Worker stopped before recording acknowledgment.');
    return;
  }
  orders.prepare('UPDATE outbox SET acknowledged = 1 WHERE order_id = ?').run(id);
  console.log(JSON.stringify({order: id, newReceipt: effect.changes === 1, acknowledged: true}));
}

function inspect() {
  console.log(JSON.stringify({
    orders: orders.prepare('SELECT id FROM orders ORDER BY id').all(),
    outbox: orders.prepare('SELECT order_id, acknowledged FROM outbox ORDER BY order_id').all(),
    receipts: provider.prepare('SELECT order_id, count(*) AS count FROM receipts GROUP BY order_id ORDER BY order_id').all()
  }, null, 2));
}

function verify(id) {
  const order = !!orders.prepare('SELECT id FROM orders WHERE id = ?').get(id);
  const acknowledged = orders.prepare('SELECT acknowledged FROM outbox WHERE order_id = ?').get(id)?.acknowledged === 1;
  const {count: receipts} = provider.prepare('SELECT count(*) AS count FROM receipts WHERE order_id = ?').get(id);
  const verified = order && acknowledged && receipts === 1;
  console.log(JSON.stringify({order: id, accepted: order, acknowledged, receipts, verified}));
  if (!verified) process.exitCode = 1;
}

switch (command) {
  case 'accept': accept(args[0]); break;
  case 'work': work(); break;
  case 'inspect': inspect(); break;
  case 'verify': verify(args[0]); break;
}
