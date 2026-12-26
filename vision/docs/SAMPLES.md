# @pymath/vision pyplot samples & recipes

All snippets assume:

```js
import { plt, writePNG, asArray } from '@pymath/vision/pyplot';
// Node only:
// await writePNG('out.png', plt.show().png);
```

## Line plot — plain arrays

```js
plt.figure({ width: 480, height: 320 });
plt.plot([0, 1, 2, 3, 4], [0, 1, 0.5, 1.5, 1], { label: 'a', color: 'b' });
plt.plot([0, 1, 2, 3, 4], [1, 0.8, 1.2, 0.5, 0], { label: 'b', color: 'orange' });
plt.title('Lines');
plt.xlabel('x'); plt.ylabel('y');
plt.legend(); plt.grid(true);
const { png } = plt.show();
```

## Line plot — Float64Array (typical @pymath/numpy / scipy output)

```js
const x = Float64Array.from({ length: 200 }, (_, i) => i * 0.05);
const y = Float64Array.from(x, t => Math.sin(t) * Math.exp(-0.1 * t));
plt.figure();
plt.plot(x, y, { color: '#2ca02c', linewidth: 2 });
plt.title('damped sine (Float64Array)');
plt.show();
```

## ndarray-like `{ data }`

```js
// Mimics what many pymath modules return
const nd = { data: new Float32Array(50).map((_, i) => Math.cos(i / 5)), shape: [50] };
plt.figure();
plt.plot(nd);           // asArray() peels .data automatically
plt.title('ndarray-like');
plt.show();
```

## Scatter

```js
const n = 100;
const sx = Float64Array.from({ length: n }, () => Math.random() * 10);
const sy = Float64Array.from({ length: n }, (_, i) => 0.5 * sx[i] + Math.random());
plt.figure();
plt.scatter(sx, sy, { s: 16, color: '#d62728' });
plt.title('Scatter');
plt.grid(true);
plt.show();
```

## Histogram

```js
const samples = Float64Array.from({ length: 1000 }, () => {
  const u = 1 - Math.random(), v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
});
plt.figure();
plt.hist(samples, { bins: 30, color: '#1f77b4' });
plt.title('Normal histogram');
plt.show();
```

## Bar chart

```js
plt.figure();
plt.bar([0, 1, 2, 3, 4], [5, 3, 7, 2, 6], { width: 0.7, color: '#ff7f0e' });
plt.title('Bars');
plt.show();
```

## Stem plot

```js
const t = Float64Array.from({ length: 16 }, (_, i) => i);
plt.figure();
plt.stem(t, Float64Array.from(t, x => Math.sin(x * 0.5)), { color: '#9467bd' });
plt.title('Stem');
plt.grid(true);
plt.show();
```

## Error bars

```js
plt.figure();
plt.errorbar([1, 2, 3, 4], [2.1, 2.8, 3.5, 3.9], [0.3, 0.2, 0.4, 0.25], {
  color: '#17becf',
  label: 'mean ± err',
});
plt.title('Error bars');
plt.legend();
plt.show();
```

## imshow — vision generators

```js
import { plasma, proceduralSample } from '@pymath/vision';

plt.figure({ width: 256, height: 256 });
plt.imshow(plasma(64, 64, { seed: 3 }));
plt.title('plasma');
plt.show();

plt.figure({ width: 256, height: 256 });
plt.imshow(proceduralSample(48, 48, { seed: 42 }));
plt.title('procedural');
plt.show();
```

## imshow — 2-D nested array (heatmap)

```js
const heat = Array.from({ length: 32 }, (_, y) =>
  Array.from({ length: 32 }, (_, x) => Math.sin(x / 4) * Math.cos(y / 5)),
);
plt.figure();
plt.imshow(heat);
plt.title('heatmap');
plt.show();
```

## Multi-series + axis limits

```js
const t = Float64Array.from({ length: 100 }, (_, i) => i * 0.1);
plt.figure({ width: 500, height: 320 });
plt.plot(t, Float64Array.from(t, Math.sin), { label: 'sin', color: 'b' });
plt.plot(t, Float64Array.from(t, Math.cos), { label: 'cos', color: 'r' });
plt.xlim(0, 8);
plt.ylim(-1.2, 1.2);
plt.legend();
plt.grid(true);
plt.title('sin / cos');
plt.show();
```

## Saving — Node vs browser

```js
const out = plt.show();

// Node / Bun
import { writePNG, writePNGSync, toNodeBuffer } from '@pymath/vision/io';
await writePNG('figure.png', out);          // or out.png
writePNGSync('figure-sync.png', out.png);
const buf = toNodeBuffer(out.png);          // Node Buffer

// Browser
import { downloadPNG, toObjectURL } from '@pymath/vision/io';
downloadPNG(out, 'figure.png');             // triggers download
const url = toObjectURL(out.png);           // for <img src> or CSS
// later: URL.revokeObjectURL(url);
```

## Using `asArray` directly

```js
import { asArray } from '@pymath/vision/pyplot';

asArray([1, 2, 3]);                          // → [1,2,3]
asArray(new Float64Array([1, 2]));           // → [1,2]
asArray({ data: new Float32Array([4, 5]) }); // → [4,5]
asArray({ values: [6, 7] });                 // → [6,7]
```

## Interop with numpy arrays

```js
import { array, linspace } from '@pymath/numpy';
import { plt } from '@pymath/vision/pyplot';

const x = linspace(0, 4 * Math.PI, 200);
const y = array(x.toArray().map(Math.sin));
plt.figure({ width: 480, height: 280 });
plt.plot(x.toArray(), y.toArray(), { color: '#1f77b4', label: 'sin' });
plt.title('numpy → vision.pyplot');
plt.legend();
plt.grid(true);
const { png } = plt.show();
// Node: await writePNG('sine.png', png);
```

## Interop with scipy signal

```js
import { array } from '@pymath/numpy';
import { signal } from '@pymath/scipy';
import { plt } from '@pymath/vision/pyplot';

const wave = array(Float64Array.from({ length: 128 }, (_, i) => Math.sin(2 * Math.PI * i / 32)));
const smooth = signal.convolve?.(wave, array([0.2, 0.2, 0.2, 0.2, 0.2])) ?? wave;
plt.figure();
plt.plot(wave.toArray(), { label: 'raw' });
plt.plot(smooth.toArray?.() ?? smooth, { label: 'smoothed' });
plt.legend();
plt.show();
```

