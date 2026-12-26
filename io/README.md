# @pymath/io

Serialization and file I/O: JSON, NPY, CSV, Arrow and Parquet.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/io
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { encodeArrayJSON, decodeArrayJSON } from '@pymath/io';

const restored = decodeArrayJSON(encodeArrayJSON([[1, 2], [3, 4]]));
assert.deepEqual(restored.toArray(), [[1, 2], [3, 4]]);
```

## Import paths

`@pymath/io`, `@pymath/io/serialization`, `@pymath/io/arrow`, `@pymath/io/parquet`, `@pymath/io/files`, `@pymath/io/node`

## Dependencies

- Uses: `@pymath/numpy`, `@pymath/pandas`.
- Used by: `@pymath/interop`, `pymath`.
- Optional peers: `apache-arrow` for Arrow IPC and `parquetjs-lite` for Parquet.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
