# @pymath/runtime

Browser and Node.js worker pools and memory profiling.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/runtime
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { NodeWorkerPool } from '@pymath/runtime/node';

const pool = new NodeWorkerPool({ size: 1 });
try {
  assert.equal(await pool.run('hypotBatch', { values: [3, 4] }), 5);
} finally {
  await pool.close();
}
```

## Import paths

`@pymath/runtime`, `@pymath/runtime/worker-pool`, `@pymath/runtime/memory-profiler`, `@pymath/runtime/node`, `@pymath/runtime/compute-worker-node`, `@pymath/runtime/compute-worker`, `@pymath/runtime/operations`

## Dependencies

- Uses: no other packages.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [runtime](docs/guides/runtime.md), carried over from pymath 1.x.
- [WORKERS](docs/guides/WORKERS.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
