import test from 'node:test';
import assert from 'node:assert/strict';
import np from '@pymath/numpy/ndarray';

test('NaN-aware NumPy reductions ignore NaN and handle all-NaN input', () => {
  const a = np.array([1, NaN, 3, 5]);
  assert.equal(np.nansum(a), 9);
  assert.equal(np.nanmean(a), 3);
  assert.equal(np.nanmin(a), 1);
  assert.equal(np.nanmax(a), 5);
  assert.equal(np.nanstd([2, NaN, 4]), 1);
  assert.ok(Number.isNaN(np.nanmean([NaN, NaN])));
  assert.ok(Number.isNaN(np.nanstd([NaN])));
});

test('broadcast and contiguous mapping retain correct results on views', () => {
  const a = np.arange(24).reshape(2, 3, 4).transpose(1, 0, 2);
  assert.deepEqual(a.map(x => x * 2).shape, [3, 2, 4]);
  assert.deepEqual(np.add(a, np.ones([1, 2, 4])).shape, [3, 2, 4]);
  assert.equal(np.add(a, 1).get(2, 1, 3), 24);
});
