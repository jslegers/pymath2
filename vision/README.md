# @pymath/vision

Image generation and pixel buffers for **frontend** (Canvas / OffscreenCanvas) and **backend** (raw RGBA + pure-JS PNG). Part of the pymath family.

## Install

```sh
npm install @pymath/vision
```

## Quick start

```js
import assert from 'node:assert/strict';
import { proceduralSample, toPNG } from '@pymath/vision';

const img = proceduralSample(64, 64, { seed: 1 });
const png = toPNG(img);
assert.ok(png.byteLength > 100);
// Node: fs.writeFileSync('out.png', Buffer.from(png))
// Browser: download via URL.createObjectURL(new Blob([png], { type: 'image/png' }))
```

## Import paths

`@pymath/vision`, `@pymath/vision/generate`, `@pymath/vision/noise`, `@pymath/vision/encode`, `@pymath/vision/canvas`, `@pymath/vision/pyplot`

## Notes

- No native dependencies. PNG encoding is a minimal store-only DEFLATE implementation.
- Procedural generators are educational — not trained diffusion models.
- Canvas helpers activate only when `OffscreenCanvas` or DOM canvas is available.

## Documentation

- [API reference](docs/API.md)
- [Testing](docs/TESTING.md)

## Matplotlib-style plotting

```js
import { plt } from '@pymath/vision/pyplot';

plt.figure({ width: 400, height: 300 });
plt.plot([0, 1, 2], [0, 1, 0], { label: 'v' });
plt.title('demo');
const { png } = plt.show(); // PNG ArrayBuffer — works in Node and browsers
```
