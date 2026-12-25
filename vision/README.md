# @pymath/vision

Image generation, **Matplotlib-style pyplot**, and pixel buffers for **frontend**
(Canvas / OffscreenCanvas) and **backend** (raw RGBA + pure-JS PNG). Part of the
pymath family.

## Install

```sh
npm install @pymath/vision
```

## Quick start

```js
import assert from 'node:assert/strict';
import { proceduralSample, toPNG, writePNG } from '@pymath/vision';

const img = proceduralSample(64, 64, { seed: 1 });
const png = toPNG(img);
assert.ok(png.byteLength > 100);

// Node
await writePNG('out.png', png);

// Browser
// import { downloadPNG, toObjectURL } from '@pymath/vision/io';
// downloadPNG(png, 'out.png');
// const url = toObjectURL(png); // → <img src={url}>
```

## Matplotlib-style plotting

```js
import { plt, writePNG } from '@pymath/vision/pyplot';
// or: import { plt } from '@pymath/vision';

plt.figure({ width: 480, height: 320 });
plt.plot([0, 1, 2, 3], [0, 1, 0, 1], { label: 'wave', color: 'b' });
plt.scatter([0.5, 1.5], [0.5, 0.5], { s: 30, color: 'r', label: 'pts' });
plt.title('demo');
plt.xlabel('x');
plt.ylabel('y');
plt.legend();
plt.grid(true);

const { png } = plt.show();          // PNG ArrayBuffer + optional canvas
await writePNG('demo.png', png);     // Node convenience
// plt.savefig('demo.png');          // browser → triggers download
```

### Supported plot types

| Function     | Description                          |
|--------------|--------------------------------------|
| `plot`       | Line series (x,y or y-only)          |
| `scatter`    | Point cloud                          |
| `bar`        | Vertical bars                        |
| `hist`       | Histogram                            |
| `stem`       | Stem / discrete sequence             |
| `errorbar`   | Points with vertical error bars      |
| `imshow`     | Image / heatmap (vision img or 2-D)  |

### Data types accepted

`asArray()` (exported) coerces:

- `number[]` / nested arrays
- TypedArrays (`Float64Array`, `Float32Array`, …)
- pymath / numpy-like `{ data, shape }`
- objects with `.data`, `.array`, `.values`, or `.toArray()`

### Convenience I/O (`@pymath/vision/io`)

| Helper            | Environment | Purpose                                      |
|-------------------|-------------|----------------------------------------------|
| `writePNG(path, png)` | Node/Bun | `fs.promises.writeFile` (dynamic import)    |
| `writePNGSync`    | Node        | Synchronous write                            |
| `toObjectURL(png)`| Browser     | `URL.createObjectURL(Blob)`                  |
| `downloadPNG(png, name)` | Browser | Create object URL + trigger `<a download>` |
| `toNodeBuffer(png)` | Node      | `Buffer.from(png)` when available            |

All accept a raw `ArrayBuffer` / `Uint8Array` **or** the `{ png }` object
returned by `show()` / `savefig()`.

## Import paths

```
@pymath/vision
@pymath/vision/generate
@pymath/vision/noise
@pymath/vision/encode
@pymath/vision/canvas
@pymath/vision/pyplot
@pymath/vision/plt
@pymath/vision/io
```

## Examples

See [`examples/pyplot-samples.mjs`](examples/pyplot-samples.mjs) for line,
scatter, hist, bar, stem, errorbar, imshow, multi-series, TypedArray, and
ndarray-like inputs. Run:

```sh
node examples/pyplot-samples.mjs
```

## Notes

- No native dependencies. PNG encoding is a minimal store-only DEFLATE implementation.
- Procedural generators are educational — not trained diffusion models.
- Canvas helpers activate only when `OffscreenCanvas` or DOM canvas is available.
- Tick labels, titles, and legends use a built-in 5×7 bitmap font.

## Documentation

- [API reference](docs/API.md)
- [Samples & recipes](docs/SAMPLES.md)
- [Testing](docs/TESTING.md)
