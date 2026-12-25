import test from 'node:test';
import assert from 'node:assert/strict';
import {
  plt, figure, plot, scatter, bar, hist, stem, errorbar, imshow,
  title, xlabel, ylabel, grid, legend, savefig, show, close, clf, asArray,
} from '../../src/pyplot.js';
import { plasma } from '../../src/generate.js';
import { writePNG, toNodeBuffer } from '../../src/io.js';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('pyplot line and scatter produce PNG', () => {
  clf();
  const fig = figure({ width: 320, height: 240 });
  plot([0, 1, 2, 3], [0, 1, 0, 1], { label: 'wave' });
  scatter([0.5, 1.5], [0.5, 0.5], { s: 20, color: '#d62728' });
  title('demo');
  xlabel('x');
  ylabel('y');
  grid(true);
  legend();
  const png = fig.toPNG();
  const bytes = new Uint8Array(png);
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.length > 100);
  const saved = savefig('demo.png');
  assert.equal(saved.filename, 'demo.png');
  assert.ok(saved.png.byteLength > 0);
  close();
});

test('hist, bar, stem, errorbar', () => {
  const fig = figure({ width: 200, height: 150 });
  hist([1, 2, 2, 3, 3, 3, 4], { bins: 4 });
  const out = show();
  assert.ok(out.png.byteLength > 0);
  assert.equal(out.backend === 'buffer' || out.backend === 'canvas', true);
  close();

  figure({ width: 200, height: 150 });
  bar([0, 1, 2], [3, 1, 4], { color: 'orange' });
  assert.ok(show().png.byteLength > 0);
  close();

  figure({ width: 200, height: 150 });
  stem([0, 1, 2, 3], [1, -1, 0.5, -0.5]);
  assert.ok(show().png.byteLength > 0);
  close();

  figure({ width: 200, height: 150 });
  errorbar([1, 2, 3], [2, 3, 2.5], [0.2, 0.3, 0.1]);
  assert.ok(show().png.byteLength > 0);
  close();
});

test('imshow', () => {
  const fig2 = figure({ width: 128, height: 128 });
  imshow(plasma(32, 32, { seed: 3 }));
  const png = fig2.toPNG();
  assert.ok(new Uint8Array(png)[0] === 137);
  close();
});

test('asArray coerces TypedArray and ndarray-like', () => {
  assert.deepEqual(asArray([1, 2, 3]), [1, 2, 3]);
  assert.deepEqual(asArray(new Float64Array([4, 5])), [4, 5]);
  assert.deepEqual(asArray({ data: new Float32Array([6, 7]) }), [6, 7]);
  assert.deepEqual(asArray({ values: [8, 9] }), [8, 9]);
  assert.deepEqual(asArray(42), [42]);
});

test('plt namespace mirrors matplotlib names', () => {
  assert.equal(typeof plt.plot, 'function');
  assert.equal(typeof plt.savefig, 'function');
  assert.equal(typeof plt.imshow, 'function');
  assert.equal(typeof plt.bar, 'function');
  assert.equal(typeof plt.stem, 'function');
  assert.equal(typeof plt.errorbar, 'function');
  assert.equal(typeof plt.writePNG, 'function');
  assert.equal(typeof plt.asArray, 'function');
});

test('writePNG writes a real file', async () => {
  const dir = join(tmpdir(), 'pymath-vision-test');
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 't.png');
  figure({ width: 80, height: 60 });
  plot([0, 1], [0, 1]);
  const { png } = show();
  const r = await writePNG(path, png);
  assert.equal(r.path, path);
  assert.ok(r.bytes > 50);
  const buf = toNodeBuffer(png);
  assert.ok(buf.byteLength > 50);
  close();
});
