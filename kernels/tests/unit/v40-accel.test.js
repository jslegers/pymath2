import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { stableHypot, dotF64, sumF64, saxpyF64, addF64, mulF64 } from '@pymath/kernels/buffers';
import { matmulCpu } from '@pymath/kernels/performance';

describe('shared numeric kernels', () => {
  it('hypot dot sum saxpy', () => {
    assert.equal(stableHypot([3, 4]), 5);
    assert.equal(dotF64([1, 2, 3], [4, 5, 6]), 32);
    assert.equal(sumF64([1, 2, 3]), 6);
    assert.deepEqual(Array.from(saxpyF64(2, [1, 1], [0, 1])), [2, 3]);
    assert.deepEqual(Array.from(addF64([1, 2], [3, 4])), [4, 6]);
    assert.deepEqual(Array.from(mulF64([2, 3], [4, 5])), [8, 15]);
  });
  it('matmulCpu', () => {
    const c = matmulCpu(Float64Array.from([1, 2, 3, 4]), Float64Array.from([1, 0, 0, 1]), 2, 2, 2);
    assert.deepEqual(Array.from(c), [1, 2, 3, 4]);
  });
});
