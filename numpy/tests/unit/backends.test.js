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

test('js add/mul/sum', () => {
  const a = new Float64Array([1, 2, 3]);
  const b = new Float64Array([4, 5, 6]);
  assert.deepEqual([...js.addF64(a, b)], [5, 7, 9]);
  assert.deepEqual([...js.mulF64(a, b)], [4, 10, 18]);
  assert.equal(js.sumF64(a), 6);
});

test('initBackend auto', async () => {
  const name = await initBackend('auto');
  assert.match(name, /wasm|js|webgpu/);
  assert.ok(getBackend());
});

test('wasm matches js', async () => {
  await initBackend('wasm');
  if (!hasWebAssembly() || !backendName().includes('wasm')) return;
  await wasm.init();
  const a = new Float64Array([1.5, 2.5, 3, 4]);
  const b = new Float64Array([10, 20, 30, 40]);
  assert.equal(wasm.sumF64(a), js.sumF64(a));
  assert.deepEqual([...wasm.addF64(a, b)], [...js.addF64(a, b)]);
  assert.deepEqual([...wasm.mulF64(a, b)], [...js.mulF64(a, b)]);
});

test('force js', async () => {
  assert.equal(await initBackend('js'), 'js');
});

test('preferredBackendSync', () => {
  assert.match(preferredBackendSync(), /wasm|js/);
});
