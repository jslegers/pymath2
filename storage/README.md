# @pymath/storage

Typed shared column storage with null masks, dtype promotion and worker transfer helpers.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/storage
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { SharedStorage, promoteDtypes } from '@pymath/storage';

assert.equal(typeof SharedStorage, 'function');
assert.equal(promoteDtypes('int32', 'float64'), 'float64');
```

## Import paths

`@pymath/storage`, `@pymath/storage/storage`

## Dependencies

- Uses: no other packages.
- Used by: `@pymath/interop`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [STORAGE-AND-RUNTIME](docs/guides/STORAGE-AND-RUNTIME.md), carried over from pymath 1.x.
- [SHARED-STORAGE-AND-WORKERS](docs/guides/SHARED-STORAGE-AND-WORKERS.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
