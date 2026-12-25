import test from 'node:test';
import assert from 'node:assert/strict';
import {
  noiseField, fbm2D, mulberry32,
  encodePNG, encodeFloatRGB,
  gradient, checkerboard, plasma, proceduralSample, toRGBA, toPNG, render,
  isCanvasAvailable,
} from '@pymath/vision';

test('noise is deterministic for a fixed seed', () => {
  const a = fbm2D(1.5, 2.5, { seed: 7 });
  const b = fbm2D(1.5, 2.5, { seed: 7 });
  assert.equal(a, b);
  assert.ok(a >= 0 && a <= 1);
  const rng = mulberry32(1);
  assert.ok(rng() >= 0 && rng() < 1);
});

test('noiseField fills expected length', () => {
  const f = noiseField(32, 16, { seed: 1, scale: 0.1 });
  assert.equal(f.length, 32 * 16);
});

test('generators produce correct shapes', () => {
  const g = gradient(8, 4);
  assert.equal(g.data.length, 8 * 4 * 3);
  const c = checkerboard(16, 16, { cell: 4 });
  assert.equal(c.channels, 3);
  const p = plasma(10, 10);
  assert.equal(p.channels, 1);
  const s = proceduralSample(12, 8, { seed: 99 });
  assert.equal(s.width, 12);
  assert.equal(s.height, 8);
});

test('PNG encoding produces a valid signature', () => {
  const img = gradient(4, 4);
  const png = toPNG(img);
  const bytes = new Uint8Array(png);
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.length > 50);
  const rgba = toRGBA(img);
  assert.equal(rgba.length, 4 * 4 * 4);
  assert.equal(rgba[3], 255);
});

test('render returns buffer backend on Node', () => {
  const img = plasma(8, 8);
  const out = render(img);
  assert.ok(out.png.byteLength > 0);
  assert.ok(out.rgba.length === 8 * 8 * 4);
  // Node typically has no canvas
  assert.equal(typeof isCanvasAvailable(), 'boolean');
});
