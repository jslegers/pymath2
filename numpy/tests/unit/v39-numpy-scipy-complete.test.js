import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ediff1d, flatnonzero, trim_zeros, vdot, kron, fromfunction, vander, linalg } from '@pymath/numpy/ndarray';

describe('numpy extras', () => {
  it('ediff1d flatnonzero trim', () => {
    assert.deepEqual(ediff1d([1, 3, 6]).toArray(), [2, 3]);
    assert.deepEqual(flatnonzero([0, 2, 0]).toArray(), [1]);
    assert.deepEqual(trim_zeros([0, 1, 2, 0, 0]).toArray(), [1, 2]);
  });
  it('vdot kron fromfunction vander', () => {
    assert.equal(vdot([1, 2], [3, 4]), 11);
    assert.equal(kron([[1, 2]], [[0, 1]]).shape[1], 4);
    assert.deepEqual(fromfunction((i) => i * i, [3]).toArray(), [0, 1, 4]);
    assert.equal(vander([1, 2], 2).shape[0], 2);
  });
  it('svd', () => {
    const [, S] = linalg.svd([[2, 0], [0, 3]]);
    const s = S.toArray().slice().sort((a, b) => b - a);
    assert.ok(Math.abs(s[0] - 3) < 1e-6);
  });
});
