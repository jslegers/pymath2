import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nanargmax, nanargmin, vectorize } from '@pymath/numpy/ndarray';

describe('numpy nanarg / vectorize', () => {
  it('nanargmax skips NaN', () => {
    assert.equal(nanargmax([1, NaN, 7, 3]), 2);
    assert.equal(nanargmin([1, NaN, 7, -2]), 3);
  });
  it('vectorize maps', () => {
    const f = vectorize((x) => x + 1);
    assert.deepEqual(f([1, 2, 3]).toArray(), [2, 3, 4]);
  });
});
