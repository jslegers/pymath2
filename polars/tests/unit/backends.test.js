import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initBackend,
  getBackend,
  backendName,
  preferredBackendSync,
  hasWebAssembly,
} from '../../src/backends/index.js';
import * as js from '../../src/backends/js-engine.js';
import * as wasm from '../../src/backends/wasm-engine.js';

test('js engine sum/mean/min/max', () => {
  const values = [1, 2, null, 3, NaN, 4];
  assert.deepEqual(js.sum(values), { sum: 10, count: 4 });
  assert.equal(js.mean(values), 2.5);
  assert.equal(js.min(values), 1);
  assert.equal(js.max(values), 4);
});

test('initBackend auto selects wasm or js', async () => {
  const name = await initBackend('auto');
  assert.match(name, /wasm|js|webgpu/);
  assert.equal(typeof backendName(), 'string');
  assert.ok(getBackend());
});

test('force js backend', async () => {
  assert.equal(await initBackend('js'), 'js');
  assert.equal(backendName(), 'js');
});

test('wasm engine matches js sum when available', async () => {
  await initBackend('wasm');
  const values = [1.5, 2.5, 3, 4];
  if (hasWebAssembly() && backendName().includes('wasm')) {
    await wasm.init();
    const w = wasm.sum(values);
    const j = js.sum(values);
    assert.equal(w.sum, j.sum);
    assert.equal(w.count, j.count);
  } else {
    assert.equal(backendName(), 'js');
  }
});

test('preferredBackendSync is wasm or js', () => {
  assert.match(preferredBackendSync(), /wasm|js/);
});

test('js filterMap and sortIndices', () => {
  const rows = [{ v: 3 }, { v: 1 }, { v: 2 }];
  const filtered = js.filterMap(rows, r => r.v > 1, r => r.v);
  assert.deepEqual(filtered, [3, 2]);
  assert.deepEqual(js.sortIndices([3, 1, 2]), [1, 2, 0]);
  assert.deepEqual(js.sortIndices([3, 1, 2], true), [0, 2, 1]);
});
