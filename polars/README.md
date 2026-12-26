# @pymath/polars

Polars-inspired lazy query and expression API with internal WebAssembly / WebGPU backends and a pure JavaScript fallback (nodejs-polars-aligned surface; no native addons).

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/polars
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { lazy, col } from '@pymath/polars';

const out = lazy([{ x: 1 }, { x: 4 }]).filter(col('x').gt(2)).collect();
assert.equal(out.length, 1);
```

## Import paths

`@pymath/polars`, `@pymath/polars/polars`

## Dependencies

- Uses: `@pymath/pandas`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [polars](docs/guides/polars.md), carried over from pymath 1.x.
- [POLARS-API](docs/guides/POLARS-API.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)


## Backends

| Backend | When | Notes |
| --- | --- | --- |
| **wasm** | `WebAssembly` available | Embedded `sum_f64` kernel; no external WASM download |
| **webgpu** | `navigator.gpu` | Capability path for future GPU reductions |
| **js** | Always | Pure JavaScript; used when WASM/GPU unavailable |

```js
import { initPolars, getPolarsBackend } from '@pymath/polars';
await initPolars('auto');
console.log(getPolarsBackend());
```
