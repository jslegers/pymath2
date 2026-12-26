# @pymath/zarr samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { zarr, MemoryStore } from '@pymath/zarr';

const store = new MemoryStore();
const z = zarr.create([4], { chunks: [2], store, path: 't' });
assert.ok(z);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
