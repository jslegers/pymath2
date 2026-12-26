# @pymath/kernels

Typed-array kernels: CPU matrix multiplication, buffer helpers, memory pool, acceleration registry and backend selection.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/kernels
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { matmulCpu, memoryPool } from '@pymath/kernels';

const out = matmulCpu(Float64Array.of(1, 2, 3, 4), Float64Array.of(1, 0, 0, 1), 2, 2, 2);
assert.deepEqual(Array.from(out), [1, 2, 3, 4]);

const buffer = memoryPool.acquire(Float64Array, 8);
memoryPool.release(buffer);
```

## Import paths

`@pymath/kernels`, `@pymath/kernels/performance`, `@pymath/kernels/buffers`, `@pymath/kernels/adaptive`

## Dependencies

- Uses: no other packages.
- Used by: `@pymath/numpy`, `@pymath/accel`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
