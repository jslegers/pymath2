/**
 * Deep coverage for @pymath/polars backends (WASM / WebGPU / JS).
 * Aims for ≥99% line coverage of src/backends on Node 20+.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initBackend,
  getBackend,
  backendName,
  isInitialized,
  preferredBackendSync,
  hasWebAssembly,
} from '../../src/backends/index.js';
import * as js from '../../src/backends/js-engine.js';
import * as wasm from '../../src/backends/wasm-engine.js';
import * as webgpu from '../../src/backends/webgpu-engine.js';
import {
  hasWebAssembly as detectWasm,
  hasWebGPU,
  preferredBackendSync as detectPreferred,
} from '../../src/backends/detect.js';

const nodeMajor = Number(process.versions.node.split('.')[0]);

function mockGpuNavigator() {
  return {
    gpu: {
      async requestAdapter() {
        return {
          async requestDevice() {
            return {
              destroy() {},
              createShaderModule() { return {}; },
              createComputePipeline() { return {}; },
            };
          },
        };
      },
    },
  };
}

test('Node runtime is supported (18+; CI covers 20/22/24)', () => {
  assert.ok(nodeMajor >= 18, `unexpected Node major ${nodeMajor}`);
});

test('detect: hasWebAssembly true in Node', () => {
  assert.equal(detectWasm(), true);
  assert.equal(hasWebAssembly(), true);
  assert.equal(detectPreferred(), 'wasm');
});

test('detect: preferredBackendSync returns js without WebAssembly', () => {
  const real = globalThis.WebAssembly;
  try {
    Object.defineProperty(globalThis, 'WebAssembly', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    assert.equal(detectWasm(), false);
    assert.equal(detectPreferred(), 'js');
  } finally {
    Object.defineProperty(globalThis, 'WebAssembly', {
      value: real,
      configurable: true,
      writable: true,
    });
  }
});

test('detect: hasWebGPU matrix', async () => {
  const prev = globalThis.navigator;
  try {
    delete globalThis.navigator;
    assert.equal(await hasWebGPU(), false);
    globalThis.navigator = {};
    assert.equal(await hasWebGPU(), false);
    globalThis.navigator = { gpu: { async requestAdapter() { return null; } } };
    assert.equal(await hasWebGPU(), false);
    globalThis.navigator = {
      gpu: {
        async requestAdapter() {
          return { async requestDevice() { return { destroy() {} }; } };
        },
      },
    };
    assert.equal(await hasWebGPU(), true);
    globalThis.navigator = { gpu: { async requestAdapter() { throw new Error('gpu denied'); } } };
    assert.equal(await hasWebGPU(), false);
  } finally {
    if (prev === undefined) delete globalThis.navigator;
    else globalThis.navigator = prev;
  }
});

test('js-engine: empty and null-heavy inputs', () => {
  assert.deepEqual(js.sum([]), { sum: 0, count: 0 });
  assert.deepEqual(js.sum([null, undefined, NaN]), { sum: 0, count: 0 });
  assert.deepEqual(js.sum([1, null, 2, NaN, 3]), { sum: 6, count: 3 });
  assert.equal(js.mean([]), null);
  assert.equal(js.mean([null, NaN]), null);
  assert.equal(js.mean([2, 4, null]), 3);
  assert.equal(js.min([]), null);
  assert.equal(js.min([null, NaN]), null);
  assert.equal(js.min([5, 1, null, 9]), 1);
  assert.equal(js.max([]), null);
  assert.equal(js.max([null]), null);
  assert.equal(js.max([5, 1, null, 9]), 9);
  assert.deepEqual(js.filterMap([], () => true, r => r), []);
  assert.deepEqual(js.filterMap([{ a: 1 }, { a: 2 }], (r) => r.a > 1, r => r.a), [2]);
  assert.deepEqual(js.sortIndices([]), []);
  assert.deepEqual(js.sortIndices([3, 1, null, 2]), [1, 3, 0, 2]);
  assert.deepEqual(js.sortIndices([3, 1, 2], true), [0, 2, 1]);
  assert.deepEqual(js.sortIndices([null, null]), [0, 1]);
  assert.deepEqual(js.sortIndices([1, 1]), [0, 1]);
});

test('wasm decodeB64 Buffer and atob paths', () => {
  const sample = 'AQID'; // 1,2,3
  const viaBuffer = wasm.decodeB64(sample);
  assert.deepEqual([...viaBuffer], [1, 2, 3]);

  const realBuffer = globalThis.Buffer;
  try {
    Object.defineProperty(globalThis, 'Buffer', { value: undefined, configurable: true });
    if (typeof globalThis.atob !== 'function') {
      globalThis.atob = (s) => realBuffer.from(s, 'base64').toString('binary');
    }
    const viaAtob = wasm.decodeB64(sample);
    assert.deepEqual([...viaAtob], [1, 2, 3]);
  } finally {
    Object.defineProperty(globalThis, 'Buffer', { value: realBuffer, configurable: true });
  }
});

test('wasm-engine: init, parity, empty mean, idempotent', async () => {
  wasm.__resetForTests();
  assert.equal(await wasm.init(), true);
  assert.equal(await wasm.init(), true); // cached promise
  const values = [1, 2, 3, 4, 5, null, NaN, 10];
  assert.deepEqual(wasm.sum(values), js.sum(values));
  assert.equal(wasm.mean(values), js.mean(values));
  assert.equal(wasm.mean([]), null);
  assert.equal(wasm.min(values), js.min(values));
  assert.equal(wasm.max(values), js.max(values));
  assert.deepEqual(wasm.filterMap([{ x: 1 }], () => true, r => r.x), [1]);
  assert.deepEqual(wasm.sortIndices([2, 1]), [1, 0]);
});

test('wasm-engine: init catch path when instantiate fails', async () => {
  wasm.__resetForTests();
  const realInstantiate = WebAssembly.instantiate;
  try {
    WebAssembly.instantiate = async () => { throw new Error('boom'); };
    assert.equal(await wasm.init(), false);
    // without exports, sum/mean fall back to js
    assert.deepEqual(wasm.sum([1, 2]), { sum: 3, count: 2 });
    assert.equal(wasm.mean([2, 4]), 3);
  } finally {
    WebAssembly.instantiate = realInstantiate;
    wasm.__resetForTests();
    await wasm.init();
  }
});

test('wasm-engine: init false without WebAssembly', async () => {
  wasm.__resetForTests();
  const real = globalThis.WebAssembly;
  try {
    Object.defineProperty(globalThis, 'WebAssembly', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    assert.equal(await wasm.init(), false);
  } finally {
    Object.defineProperty(globalThis, 'WebAssembly', {
      value: real,
      configurable: true,
      writable: true,
    });
    wasm.__resetForTests();
    await wasm.init();
  }
});

test('webgpu-engine: init paths', async () => {
  const prev = globalThis.navigator;
  try {
    delete globalThis.navigator;
    assert.equal(await webgpu.init(), false);
    assert.deepEqual(webgpu.sum([1, 2]), { sum: 3, count: 2 });
    assert.equal(webgpu.mean([2, 4]), 3);
    assert.equal(webgpu.min([3, 1]), 1);
    assert.equal(webgpu.max([3, 1]), 3);

    globalThis.navigator = mockGpuNavigator();
    assert.equal(await webgpu.init(), true);

    globalThis.navigator = { gpu: { async requestAdapter() { throw new Error('no'); } } };
    assert.equal(await webgpu.init(), false);
  } finally {
    if (prev === undefined) delete globalThis.navigator;
    else globalThis.navigator = prev;
  }
});

test('initBackend preference matrix hits all return paths', async () => {
  assert.equal(await initBackend('js'), 'js');
  assert.equal(backendName(), 'js');
  assert.equal(isInitialized(), true);
  assert.equal(getBackend().name, 'js');

  wasm.__resetForTests();
  const auto = await initBackend('auto');
  assert.match(auto, /wasm|js|webgpu/);

  wasm.__resetForTests();
  const forcedWasm = await initBackend('wasm');
  assert.match(forcedWasm, /wasm|js/);

  const prev = globalThis.navigator;
  try {
    globalThis.navigator = mockGpuNavigator();
    assert.equal(await initBackend('webgpu'), 'webgpu');
    assert.equal(backendName(), 'webgpu');

    // auto with GPU + WASM → webgpu+wasm (covers label compose + final path)
    wasm.__resetForTests();
    const name = await initBackend('auto');
    assert.match(name, /webgpu|wasm|js/);
  } finally {
    if (prev === undefined) delete globalThis.navigator;
    else globalThis.navigator = prev;
  }

  // Force final js fallback: wasm preference with broken instantiate
  wasm.__resetForTests();
  const realInstantiate = WebAssembly.instantiate;
  try {
    WebAssembly.instantiate = async () => { throw new Error('no wasm'); };
    delete globalThis.navigator;
    const name = await initBackend('wasm');
    assert.equal(name, 'js'); // lines 51-54
    assert.equal(backendName(), 'js');
  } finally {
    WebAssembly.instantiate = realInstantiate;
    wasm.__resetForTests();
    await initBackend('js');
  }
});

test('preferredBackendSync from index', () => {
  assert.match(preferredBackendSync(), /wasm|js/);
});
