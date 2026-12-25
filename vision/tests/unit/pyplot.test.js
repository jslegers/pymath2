import test from 'node:test';
import assert from 'node:assert/strict';
import {
  plt, figure, plot, scatter, hist, imshow, title, xlabel, ylabel,
  grid, savefig, show, close, clf,
} from '@pymath/vision/pyplot';
import { plasma } from '@pymath/vision';

test('pyplot line and scatter produce PNG', () => {
  clf();
  const fig = figure({ width: 320, height: 240 });
  plot([0, 1, 2, 3], [0, 1, 0, 1], { label: 'wave' });
  scatter([0.5, 1.5], [0.5, 0.5], { s: 20, color: '#d62728' });
  title('demo');
  xlabel('x');
  ylabel('y');
  grid(true);
  const png = fig.toPNG();
  const bytes = new Uint8Array(png);
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.length > 100);
  const saved = savefig('demo.png');
  assert.equal(saved.filename, 'demo.png');
  assert.ok(saved.png.byteLength > 0);
  close();
});

test('hist and imshow', () => {
  const fig = figure({ width: 200, height: 150 });
  hist([1, 2, 2, 3, 3, 3, 4], { bins: 4 });
  const out = show();
  assert.ok(out.png.byteLength > 0);
  assert.equal(out.backend === 'buffer' || out.backend === 'canvas', true);
  close();

  const fig2 = figure({ width: 128, height: 128 });
  imshow(plasma(32, 32, { seed: 3 }));
  const png = fig2.toPNG();
  assert.ok(new Uint8Array(png)[0] === 137);
  close();
});

test('plt namespace mirrors matplotlib names', () => {
  assert.equal(typeof plt.plot, 'function');
  assert.equal(typeof plt.savefig, 'function');
  assert.equal(typeof plt.imshow, 'function');
});
