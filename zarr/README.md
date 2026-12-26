# @pymath/zarr

Zarr-inspired chunked array storage and codecs.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/zarr
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { zarr, MemoryStore } from '@pymath/zarr';

const store = new MemoryStore();
const z = zarr.create([4], { chunks: [2], store, path: 't' });
assert.ok(z);
```

## Import paths

`@pymath/zarr`, `@pymath/zarr/zarr`, `@pymath/zarr/zarr-codecs`

## Dependencies

- Uses: no other packages.
- Used by: `@pymath/dask`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)


## zarrita-inspired features

Zero-dependency APIs aligned with [zarrita.js](https://github.com/manzt/zarrita.js):

| Feature | API |
| --- | --- |
| Stores | `MemoryStore`, `MapStore`, `FetchStore` |
| Hierarchy | `Group`, `createGroup`, `open(..., { kind: 'group' })` |
| Region IO | `slice`, `get(arr, selection)`, `set(arr, selection, value)` |
| Unified open | `open(store, { kind, path })`, `openAsync` for HTTP |

```js
import { create, get, set, slice, createGroup } from '@pymath/zarr';

const z = create([8, 8], { chunks: [4, 4] });
z.fromArray(Float64Array.from({ length: 64 }, (_, i) => i));
const block = get(z, [slice(0, 4), slice(0, 4)]);
set(z, [0, null], 0);
```
