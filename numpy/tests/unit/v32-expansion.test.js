import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { corrcoef, average } from '@pymath/numpy/ndarray';

describe('corrcoef / average', () => {
  it('perfect correlation', () => {
    const R = corrcoef([1, 2, 3, 4], [2, 4, 6, 8]).toArray();
    assert.ok(Math.abs(R[0][1] - 1) < 1e-10);
  });
  it('weighted average', () => {
    assert.equal(average([1, 2, 3], { weights: [1, 1, 3] }), 2.4);
  });
});
