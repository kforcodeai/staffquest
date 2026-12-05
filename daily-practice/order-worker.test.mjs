import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const lab = fileURLToPath(new URL('./dist/labs/order-worker.mjs', import.meta.url));
const [major, minor] = process.versions.node.split('.').map(Number);
const available = major > 22 || (major === 22 && minor >= 13);

function setup(t) {
  const directory = mkdtempSync(join(tmpdir(), 'staffquest-order-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  return (status, ...args) => {
    const run = spawnSync(process.execPath, [lab, directory, ...args], {encoding: 'utf8', timeout: 10000});
    assert.equal(run.status, status, run.error?.message || run.stderr);
    return run.stdout ? JSON.parse(run.stdout) : null;
  };
}

test('worker lab proves atomic acceptance and safe replay after an effect', {skip: !available}, t => {
  const run = setup(t);
  run(75, 'accept', 'order-100', '--stop-before-commit');
  assert.deepEqual(run(0, 'inspect'), {orders: [], outbox: [], receipts: []});

  run(0, 'accept', 'order-100');
  run(0, 'accept', 'order-100');
  run(75, 'work', '--stop-after-effect');
  assert.deepEqual(run(0, 'inspect'), {
    orders: [{id: 'order-100'}],
    outbox: [{order_id: 'order-100', acknowledged: 0}],
    receipts: [{order_id: 'order-100', count: 1}]
  });

  assert.equal(run(0, 'work').newReceipt, false);
  run(0, 'accept', 'order-100');
  assert.deepEqual(run(0, 'work'), {pending: false});
  assert.deepEqual(run(0, 'verify', 'order-100'), {
    order: 'order-100', accepted: true, acknowledged: true, receipts: 1, verified: true
  });
});

test('verification detects a duplicate from unstable provider keys', {skip: !available}, t => {
  const run = setup(t);
  run(0, 'accept', 'order-101');
  run(75, 'work', '--allow-duplicate', '--stop-after-effect');
  assert.equal(run(0, 'work', '--allow-duplicate').newReceipt, true);
  assert.equal(run(1, 'verify', 'order-101').receipts, 2);
});
