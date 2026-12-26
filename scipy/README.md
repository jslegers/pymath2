# @pymath/scipy

SciPy-inspired statistics, linear algebra, integration, optimization, interpolation, signal, spatial and special functions.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/scipy
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy';

assert.equal(typeof scipy.optimize, 'object');
assert.equal(typeof scipy.stats, 'object');
```

## Import paths

`@pymath/scipy`, `@pymath/scipy/scipy`

## Dependencies

- Uses: `@pymath/numpy`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [scipy](docs/guides/scipy.md), carried over from pymath 1.x.
- [SCIPY-API](docs/guides/SCIPY-API.md), carried over from pymath 1.x.
- [POLARs-SCIPY-API](docs/guides/POLARs-SCIPY-API.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
