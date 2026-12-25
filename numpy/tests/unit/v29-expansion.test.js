import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nan_to_num, isin, union1d, intersect1d, setdiff1d, setxor1d } from '@pymath/numpy/ndarray';

describe('numpy set ops / nan_to_num', () => {
  it('nan_to_num', () => {
    const a = nan_to_num([1, NaN, Infinity], { nan: -1, posinf: 99 }).toArray();
    assert.deepEqual(a, [1, -1, 99]);
  });
  it('isin and set ops', () => {
    assert.deepEqual(isin([1, 2, 3], [2]).toArray(), [0, 1, 0]);
    assert.deepEqual(union1d([1, 2], [2, 3]).toArray(), [1, 2, 3]);
    assert.deepEqual(intersect1d([1, 2, 3], [2, 3, 4]).toArray(), [2, 3]);
    assert.deepEqual(setdiff1d([1, 2, 3], [3]).toArray(), [1, 2]);
    assert.deepEqual(setxor1d([1, 2], [2, 3]).toArray(), [1, 3]);
  });
});
