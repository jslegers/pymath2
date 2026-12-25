import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { jit, registerXLABackend, clearXLABackends } from '@pymath/accel/jit';
import { cuda, getCudaInfo, registerCudaBackend, clearCudaBackend, cudaMatmul } from '@pymath/accel/cuda';

describe('JIT tracer', () => {
  it('traces api-style function', async () => {
    const f = jit((api, x, y) => api.add(api.mul(x, y), api.const([1, 1])));
    const out = await f([2, 3], [4, 5]);
    assert.deepEqual(Array.from(out), [9, 16]);
    assert.ok(f.lower());
  });
  it('xla backend hook', async () => {
    clearXLABackends();
    registerXLABackend(async () => [42]);
    const f = jit((api, x) => api.add(x, api.const(1)));
    const out = await f([1]);
    assert.deepEqual(out, [42]);
    clearXLABackends();
  });
});

describe('CUDA registry', () => {
  it('reports availability and falls back', async () => {
    clearCudaBackend();
    const info = getCudaInfo();
    assert.equal(info.cuda, false);
    assert.ok(['cpu', 'webgpu'].includes(info.backend));
    const C = await cudaMatmul([1, 0, 0, 1], [2, 3, 4, 5], 2, 2, 2);
    assert.deepEqual(Array.from(C), [2, 3, 4, 5]);
  });
  it('uses registered backend', async () => {
    registerCudaBackend({
      isAvailable: () => true,
      deviceCount: () => 1,
      matmul: (a, b, m, k, n) => new Float64Array(m * n).fill(7),
    });
    assert.equal(cuda.isCudaAvailable(), true);
    const C = await cudaMatmul([1, 2], [3, 4], 1, 2, 1);
    assert.equal(C[0], 7);
    clearCudaBackend();
  });
});
