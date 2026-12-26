# @pymath/interop

Bridges between arrays, tables, shared storage and Python-style namespaces.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/interop
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { seriesToNDArray } from '@pymath/interop';
import { Series } from '@pymath/pandas';

assert.deepEqual(seriesToNDArray(new Series([5, 6, 7])).toArray(), [5, 6, 7]);
```

## Import paths

`@pymath/interop`, `@pymath/interop/compat`, `@pymath/interop/table-ops`

## Dependencies

- Uses: `@pymath/io`, `@pymath/math`, `@pymath/numpy`, `@pymath/pandas`, `@pymath/storage`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
