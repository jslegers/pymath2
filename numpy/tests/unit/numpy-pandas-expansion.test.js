import test from 'node:test';
import assert from 'node:assert/strict';
import { array, nanquantile, nanmedian, quantile } from '@pymath/numpy/ndarray';

test('NumPy nanquantile and nanmedian ignore NaN and respect strided views', () => {
  const base = array([1, NaN, 3, 5, NaN, 9]);
  const view = base.slice({ start: 0, stop: 6, step: 2 });
  assert.equal(nanquantile(view, 0.5), 2);
  assert.equal(nanmedian(array([1, NaN, 3, 5])), 3);
  assert.equal(nanquantile(array([NaN, NaN]), 0.5), NaN);
  assert.ok(Number.isNaN(quantile(array([1, NaN, 3]), 0.5))); 
});
