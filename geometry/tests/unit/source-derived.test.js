import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mortonEncode2D, mortonDecode2D, mortonEncode3D, mortonDecode3D,
  BinaryHeap, GeographicTilingScheme, geographicBounds,
  SampledProperty, linearInterpolate, cubicHermiteInterpolate, lagrangeInterpolate
} from '../../src/index.js';

test('Morton encoding round-trips 2D and 3D coordinates', () => {
  assert.deepEqual(mortonDecode2D(mortonEncode2D(12345, 54321)), [12345, 54321]);
  assert.deepEqual(mortonDecode3D(mortonEncode3D(123, 456, 789)), [123, 456, 789]);
  assert.throws(() => mortonEncode2D(-1, 0), RangeError);
});

test('binary heap preserves comparator order and bounded capacity', () => {
  const heap = new BinaryHeap((a, b) => a - b, { maximumLength: 3 });
  [5, 1, 4, 2].forEach(v => heap.push(v));
  assert.equal(heap.length, 3);
  assert.deepEqual([heap.pop(), heap.pop(), heap.pop()], [2, 4, 5]);
});

test('geographic tiling maps positions and tile bounds', () => {
  const scheme = new GeographicTilingScheme();
  assert.deepEqual(scheme.positionToTileXY([0, 0], 0), { x: 1, y: 0 });
  assert.deepEqual(scheme.tileXYToRectangle(1, 0, 0), [0, -90, 180, 90]);
  assert.equal(scheme.positionToTileXY([181, 0], 0), undefined);
  assert.deepEqual(geographicBounds([[2, 3], [-1, 8], [4, -2]]), [-1, -2, 4, 8]);
});

test('interpolation algorithms handle scalar and vector samples', () => {
  assert.deepEqual(linearInterpolate(1, [0, 2], [0, 10], 1), [5]);
  assert.deepEqual(linearInterpolate(1, [0, 2], [0, 2, 10, 12], 2), [5, 7]);
  assert.equal(cubicHermiteInterpolate(0.5, 0, 1, 1, 1), 0.5);
  assert.equal(lagrangeInterpolate(1.5, [0, 1, 2], [0, 1, 4]), 2.25);
});

test('sampled properties sort, replace, interpolate and extrapolate', () => {
  const samples = new SampledProperty({ stride: 2 });
  samples.addSample(2, [20, 40]).addSample(0, [0, 0]).addSample(1, [10, 20]);
  samples.addSample(1, [12, 24]);
  assert.equal(samples.length, 3);
  assert.deepEqual(samples.getValue(1.5), [16, 32]);
  assert.deepEqual(samples.getValue(-1), [0, 0]);
  assert.equal(samples.removeSample(1), true);
  assert.equal(samples.removeSample(9), false);
  const linearExtrapolation = new SampledProperty({ extrapolation: 'linear' });
  linearExtrapolation.addSample(0, 0).addSample(10, 20);
  assert.deepEqual(linearExtrapolation.getValue(-5), [-10]);
});
