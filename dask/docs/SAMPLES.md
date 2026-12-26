# @pymath/dask samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { delayed, from_array, DistributedScheduler } from '@pymath/dask';

assert.equal(typeof delayed, 'function');
assert.equal(typeof from_array, 'function');
assert.ok(new DistributedScheduler({ workers: 2 }));
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
