import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { searchsorted, digitize, asarray } from '@pymath/numpy/ndarray';
import { linalg } from '@pymath/numpy/advanced';

describe('searchsorted / digitize', () => {
  it('searchsorted left', () => {
    assert.deepEqual(searchsorted([1, 2, 3, 4, 5], [0.5, 2, 5, 6]).toArray(), [0, 1, 4, 5]);
  });
  it('digitize', () => {
    assert.deepEqual(digitize([0.2, 6.4, 3.0, 1.6], [0, 1, 2.5, 4, 10]).toArray(), [1, 4, 3, 2]);
  });
});

describe('linalg.pinv', () => {
  it('tall matrix left inverse property', () => {
    const A = asarray([[1, 0], [0, 1], [1, 1]]);
    const Ap = linalg.pinv(A);
    // Ap @ A ≈ I
    const n = A.shape[1];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let k = 0; k < A.shape[0]; k++) s += Ap.get(i, k) * A.get(k, j);
        assert.ok(Math.abs(s - (i === j ? 1 : 0)) < 1e-8);
      }
    }
  });
});
