/**
 * Ample samples for @pymath/vision pyplot.
 *
 * Demonstrates common plot / graph types with various data shapes that
 * appear throughout the pymath2 family:
 *   - plain number[]
 *   - TypedArray (Float64Array, Float32Array)
 *   - ndarray-like { data, shape }  (mimics @pymath/numpy)
 *   - objects exposing .data / .values / .toArray()
 *
 * Run (from the vision package root, after linking deps if needed):
 *   node examples/pyplot-samples.mjs
 *
 * Outputs PNG files into ./examples/out/
 */

import { mkdirSync } from 'node:fs';
import { plt, writePNG, asArray } from '../src/pyplot.js';
import { plasma, gradient, proceduralSample } from '../src/generate.js';

const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

function save(name) {
  const { png } = plt.savefig(name);
  return writePNG(`${OUT}${name}`, png).then(r => {
    console.log('wrote', r.path, `(${r.bytes} bytes)`);
    plt.close();
    return r;
  });
}

/* ------------------------------------------------------------------ */
/*  1. Line plot — plain arrays                                        */
/* ------------------------------------------------------------------ */
plt.figure({ width: 480, height: 320 });
plt.plot([0, 1, 2, 3, 4, 5], [0, 1, 0.5, 1.5, 1, 2], { label: 'signal', color: 'b' });
plt.plot([0, 1, 2, 3, 4, 5], [2, 1.5, 1.8, 1, 0.5, 0], { label: 'trend', color: 'orange' });
plt.title('Line plot (number[])');
plt.xlabel('time');
plt.ylabel('amplitude');
plt.legend();
plt.grid(true);
await save('01-line-arrays.png');

/* ------------------------------------------------------------------ */
/*  2. Line plot — Float64Array (common pymath / numpy output)         */
/* ------------------------------------------------------------------ */
const xs = Float64Array.from({ length: 100 }, (_, i) => i * 0.1);
const ys = Float64Array.from(xs, x => Math.sin(x) * Math.exp(-x * 0.05));
plt.figure({ width: 480, height: 320 });
plt.plot(xs, ys, { color: '#2ca02c', linewidth: 2, label: 'damped sine' });
plt.title('Float64Array series');
plt.xlabel('x');
plt.ylabel('y');
plt.grid(true);
await save('02-line-float64.png');

/* ------------------------------------------------------------------ */
/*  3. ndarray-like { data } — what @pymath/numpy often returns        */
/* ------------------------------------------------------------------ */
const nd = {
  data: new Float32Array(64).map((_, i) => Math.cos(i * 0.2)),
  shape: [64],
  dtype: 'float32',
};
plt.figure({ width: 400, height: 280 });
plt.plot(nd, { color: 'purple', label: 'ndarray.data' }); // asArray peels .data
plt.title('ndarray-like { data }');
plt.grid(true);
await save('03-ndarray-like.png');

/* ------------------------------------------------------------------ */
/*  4. Scatter                                                         */
/* ------------------------------------------------------------------ */
const n = 80;
const sx = Float64Array.from({ length: n }, () => Math.random() * 10);
const sy = Float64Array.from({ length: n }, (_, i) => sx[i] * 0.6 + Math.random() * 2);
plt.figure({ width: 400, height: 320 });
plt.scatter(sx, sy, { s: 18, color: '#d62728', label: 'samples' });
plt.title('Scatter');
plt.xlabel('x');
plt.ylabel('y');
plt.grid(true);
await save('04-scatter.png');

/* ------------------------------------------------------------------ */
/*  5. Histogram                                                       */
/* ------------------------------------------------------------------ */
const samples = Float64Array.from({ length: 500 }, () => {
  // Box-Muller
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
});
plt.figure({ width: 400, height: 300 });
plt.hist(samples, { bins: 25, color: '#1f77b4' });
plt.title('Histogram (normal samples)');
plt.xlabel('value');
plt.ylabel('count');
await save('05-hist.png');

/* ------------------------------------------------------------------ */
/*  6. Bar chart                                                       */
/* ------------------------------------------------------------------ */
plt.figure({ width: 420, height: 300 });
plt.bar(['A', 'B', 'C', 'D', 'E'].map((_, i) => i), [4, 7, 2, 9, 5], {
  color: '#ff7f0e',
  width: 0.7,
  label: 'sales',
});
plt.title('Bar chart');
plt.xlabel('category');
plt.ylabel('value');
await save('06-bar.png');

/* ------------------------------------------------------------------ */
/*  7. Stem plot                                                       */
/* ------------------------------------------------------------------ */
const stemX = Float64Array.from({ length: 20 }, (_, i) => i);
const stemY = Float64Array.from(stemX, x => Math.sin(x * 0.4) * 3);
plt.figure({ width: 420, height: 280 });
plt.stem(stemX, stemY, { color: '#9467bd', label: 'seq' });
plt.title('Stem plot');
plt.grid(true);
await save('07-stem.png');

/* ------------------------------------------------------------------ */
/*  8. Error bars                                                      */
/* ------------------------------------------------------------------ */
const ex = [1, 2, 3, 4, 5];
const ey = [2.1, 2.9, 3.4, 3.8, 4.2];
const eerr = [0.3, 0.25, 0.4, 0.2, 0.35];
plt.figure({ width: 400, height: 300 });
plt.errorbar(ex, ey, eerr, { color: '#17becf', label: 'mean ± σ' });
plt.title('Error bars');
plt.xlabel('group');
plt.ylabel('measurement');
plt.grid(true);
await save('08-errorbar.png');

/* ------------------------------------------------------------------ */
/*  9. imshow — plasma / procedural                                    */
/* ------------------------------------------------------------------ */
plt.figure({ width: 320, height: 320 });
plt.imshow(plasma(64, 64, { seed: 7, scale: 0.08 }));
plt.title('imshow(plasma)');
await save('09-imshow-plasma.png');

plt.figure({ width: 320, height: 320 });
plt.imshow(proceduralSample(48, 48, { seed: 99 }));
plt.title('imshow(procedural)');
await save('10-imshow-procedural.png');

/* ------------------------------------------------------------------ */
/*  10. imshow — 2D nested array (heatmap-style)                       */
/* ------------------------------------------------------------------ */
const heat = Array.from({ length: 24 }, (_, y) =>
  Array.from({ length: 24 }, (_, x) => Math.sin(x * 0.4) * Math.cos(y * 0.3)),
);
plt.figure({ width: 300, height: 300 });
plt.imshow(heat);
plt.title('imshow(2D array)');
await save('11-imshow-2d.png');

/* ------------------------------------------------------------------ */
/*  11. Multi-series + legend + limits                                 */
/* ------------------------------------------------------------------ */
plt.figure({ width: 500, height: 340 });
const t = Float64Array.from({ length: 80 }, (_, i) => i * 0.1);
plt.plot(t, Float64Array.from(t, x => Math.sin(x)), { label: 'sin', color: 'b' });
plt.plot(t, Float64Array.from(t, x => Math.cos(x)), { label: 'cos', color: 'r' });
plt.plot(t, Float64Array.from(t, x => Math.sin(x) * Math.cos(x)), { label: 'sin·cos', color: 'g' });
plt.xlim(0, 8);
plt.ylim(-1.2, 1.2);
plt.title('Multi-series');
plt.xlabel('t');
plt.ylabel('f(t)');
plt.legend();
plt.grid(true);
await save('12-multi-series.png');

/* ------------------------------------------------------------------ */
/*  12. Object with .values (pandas / polars-ish)                      */
/* ------------------------------------------------------------------ */
const seriesLike = {
  values: [1, 3, 2, 5, 4, 6, 3, 7],
  name: 'metric',
};
plt.figure({ width: 360, height: 260 });
plt.plot(seriesLike, { color: '#8c564b', label: seriesLike.name });
plt.title('object.values');
await save('13-values-object.png');

/* ------------------------------------------------------------------ */
/*  13. Combined scatter + line                                        */
/* ------------------------------------------------------------------ */
plt.figure({ width: 420, height: 300 });
const fitX = [0, 1, 2, 3, 4, 5];
const fitY = fitX.map(x => 0.5 * x + 1);
plt.plot(fitX, fitY, { color: 'k', label: 'fit', linewidth: 2 });
plt.scatter(
  fitX.map(x => x + (Math.random() - 0.5) * 0.3),
  fitY.map(y => y + (Math.random() - 0.5) * 0.8),
  { s: 22, color: '#d62728', label: 'obs' },
);
plt.title('Scatter + regression line');
plt.legend();
plt.grid(true);
await save('14-scatter-line.png');

console.log('\nAll samples written to', OUT);
