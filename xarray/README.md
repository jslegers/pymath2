# @pymath/xarray

xarray-inspired labelled n-dimensional arrays.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/xarray
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { DataArray } from '@pymath/xarray';

const da = new DataArray([1, 2, 3, 4], { dims: ['time'] });
assert.ok(da);
```

## Import paths

`@pymath/xarray`, `@pymath/xarray/xarray`

## Dependencies

- Uses: `@pymath/numpy`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
