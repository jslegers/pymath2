import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { PymathError, ParseError, RequestError, CancelError, TimeoutError, InvalidArgumentError, isPymathError, LRUCache, debounce, throttle, deferred, withTimeout, retry } from '@pymath/util';

test('errors carry a name, code and cause and serialise cleanly', () => {
  const cause = new SyntaxError('bad token');
  const error = new ParseError('cannot read header', { cause });
  assert.ok(error instanceof PymathError && error instanceof Error && isPymathError(error));
  assert.deepEqual(error.toJSON(), { name: 'ParseError', code: 'ERR_PARSE', message: 'cannot read header' });
  assert.equal(error.cause, cause);
  const request = new RequestError('failed', { status: 503, url: '/x' });
  assert.deepEqual([request.status, request.url, request.code], [503, '/x', 'ERR_REQUEST']);
});

test('LRUCache evicts the least recently used entry and reports it', () => {
  const evicted = [];
  const cache = new LRUCache(2, { onEvict: (k, v) => evicted.push([k, v]) });
  cache.set('a', 1).set('b', 2);
  assert.equal(cache.peek('a'), 1);
  cache.set('c', 3);
  assert.deepEqual(evicted, [['a', 1]]);
  assert.equal(cache.get('b'), 2);
  cache.set('d', 4);
  assert.deepEqual([...cache.keys()], ['b', 'd']);
  assert.equal(cache.get('missing'), undefined);
  assert.equal(cache.delete('b'), true);
  cache.clear();
  assert.equal(cache.size, 0);
  assert.throws(() => new LRUCache(0), InvalidArgumentError);
});

test('debounce keeps only the last call', async () => {
  const seen = [];
  const f = debounce(v => seen.push(v), 10);
  f(1); f(2); f(3);
  await sleep(40);
  assert.deepEqual(seen, [3]);
});

test('throttle calls immediately, then once with the latest arguments', async () => {
  const seen = [];
  const f = throttle(v => seen.push(v), 10);
  f(1); f(2); f(3);
  assert.deepEqual(seen, [1]);
  await sleep(50);
  assert.deepEqual(seen, [1, 3]);
  f.cancel();
});

test('withTimeout resolves, times out or is cancelled', async () => {
  assert.equal(await withTimeout(Promise.resolve(5), 100), 5);
  await assert.rejects(withTimeout(deferred().promise, 5), TimeoutError);
  const controller = new AbortController();
  const waiting = withTimeout(deferred().promise, 1000, { signal: controller.signal });
  controller.abort();
  await assert.rejects(waiting, CancelError);
});

test('retry stops on success, exhaustion, veto or cancellation', async () => {
  let calls = 0;
  const fail = async () => { calls++; throw new Error('no'); };
  await assert.rejects(retry(fail, { attempts: 3, delay: 1 }), /no/);
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(retry(fail, { delay: 1, shouldRetry: () => false }), /no/);
  assert.equal(calls, 1);
  const controller = new AbortController();
  const waiting = retry(fail, { delay: 10_000, signal: controller.signal });
  setTimeout(() => controller.abort(), 5);
  await assert.rejects(waiting, CancelError);
});
