import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ptp, count_nonzero, lexsort } from '@pymath/numpy/ndarray';

describe('numpy ptp / count_nonzero / lexsort', () => {
  it('ptp', () => assert.equal(ptp([1, 9, 3]), 8));
  it('count_nonzero', () => assert.equal(count_nonzero([0, 1, 0, 2]), 2));
  it('lexsort primary last key', () => {
    // keys: secondary [0,1,0,1], primary [3,2,1,0] → order by primary: 3,2,1,0
    assert.deepEqual(lexsort([[0, 1, 0, 1], [3, 2, 1, 0]]).toArray(), [3, 2, 1, 0]);
  });
});
