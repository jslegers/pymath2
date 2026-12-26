# @pymath/distributed

Partitioned execution: distributed merge and group-by, HTTP transport, cluster registry, checkpoints and Raft.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/distributed
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { distributedGroupBy } from '@pymath/distributed';
import { DataFrame } from '@pymath/pandas';

const frame = new DataFrame([{ k: 'a', v: 1 }, { k: 'b', v: 2 }, { k: 'a', v: 3 }]);
const out = await distributedGroupBy(frame, 'k', { v: 'sum' });
assert.deepEqual(out.get('v_sum').toArray(), [4, 2]);
```

## Import paths

`@pymath/distributed`, `@pymath/distributed/distributed`, `@pymath/distributed/distributed-runtime`, `@pymath/distributed/raft-cluster`, `@pymath/distributed/production`, `@pymath/distributed/groupby`

## Dependencies

- Uses: `@pymath/pandas`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
