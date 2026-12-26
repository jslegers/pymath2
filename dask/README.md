# @pymath/dask

Dask-inspired task graphs, delayed values and a local scheduler.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/dask
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { delayed, from_array, DistributedScheduler } from '@pymath/dask';

assert.equal(typeof delayed, 'function');
assert.equal(typeof from_array, 'function');
assert.ok(new DistributedScheduler({ workers: 2 }));
```

## Import paths

`@pymath/dask`, `@pymath/dask/dask`, `@pymath/dask/dask-distributed`

## Dependencies

- Uses: `@pymath/zarr`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
