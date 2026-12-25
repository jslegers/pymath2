# @pymath/util

Shared error classes, an LRU cache and asynchronous timing helpers. No dependencies.

## Install

```sh
npm install @pymath/util
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { LRUCache, retry, ensure, InvalidArgumentError } from '@pymath/util';

const cache = new LRUCache(2);
cache.set('a', 1).set('b', 2);
cache.get('a');
cache.set('c', 3);
assert.deepEqual([...cache.keys()], ['a', 'c']);

assert.equal(await retry(async attempt => { if (attempt < 2) throw new Error('flaky'); return attempt; }, { delay: 1 }), 2);
assert.throws(() => ensure(false, 'x must be positive'), InvalidArgumentError);
```

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
