# @pymath/zarr

Zarr-inspired chunked array storage and codecs.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/zarr
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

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
