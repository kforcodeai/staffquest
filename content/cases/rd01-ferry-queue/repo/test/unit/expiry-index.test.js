import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExpiryIndex } from '../../src/expiry-index.js';
import { seededRandom } from '../../src/retry.js';

test('pops entries in deadline order', () => {
  const idx = new ExpiryIndex();
  idx.set('c', 30);
  idx.set('a', 10);
  idx.set('b', 20);
  assert.equal(idx.size, 3);
  assert.deepEqual(idx.peek(), { key: 'a', at: 10 });
  assert.deepEqual([idx.pop(), idx.pop(), idx.pop()].map((e) => e.key), ['a', 'b', 'c']);
  assert.equal(idx.pop(), undefined);
});

test('set moves an existing key instead of duplicating it', () => {
  const idx = new ExpiryIndex();
  idx.set('a', 10);
  idx.set('b', 20);
  idx.set('a', 50);
  assert.equal(idx.size, 2);
  assert.equal(idx.get('a'), 50);
  assert.deepEqual(idx.popDue(30).map((e) => e.key), ['b']);
  assert.deepEqual(idx.popDue(50).map((e) => e.key), ['a']);
});

test('delete removes arbitrary keys', () => {
  const idx = new ExpiryIndex();
  for (const [k, at] of [['a', 5], ['b', 1], ['c', 9], ['d', 3]]) idx.set(k, at);
  assert.equal(idx.delete('d'), true);
  assert.equal(idx.delete('d'), false);
  assert.equal(idx.has('d'), false);
  assert.deepEqual(idx.popDue(100).map((e) => e.key), ['b', 'a', 'c']);
});

test('popDue is inclusive of now', () => {
  const idx = new ExpiryIndex();
  idx.set('x', 100);
  assert.deepEqual(idx.popDue(99), []);
  assert.deepEqual(idx.popDue(100), [{ key: 'x', at: 100 }]);
});

test('stays ordered under random inserts, moves and deletes', () => {
  const rnd = seededRandom(42);
  const idx = new ExpiryIndex();
  const model = new Map();
  for (let i = 0; i < 2_000; i++) {
    const key = `k${Math.floor(rnd() * 200)}`;
    const op = rnd();
    if (op < 0.6) {
      const at = Math.floor(rnd() * 10_000);
      idx.set(key, at);
      model.set(key, at);
    } else if (op < 0.8) {
      assert.equal(idx.delete(key), model.delete(key));
    } else if (idx.size) {
      const top = idx.pop();
      const min = Math.min(...model.values());
      assert.equal(top.at, min);
      model.delete(top.key);
    }
    assert.equal(idx.size, model.size);
  }
  let last = -Infinity;
  for (const e of idx.popDue(Infinity)) {
    assert.ok(e.at >= last);
    last = e.at;
  }
});
