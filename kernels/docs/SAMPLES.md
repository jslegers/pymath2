# @pymath/kernels samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { matmulCpu, memoryPool } from '@pymath/kernels';

const out = matmulCpu(Float64Array.of(1, 2, 3, 4), Float64Array.of(1, 0, 0, 1), 2, 2, 2);
assert.deepEqual(Array.from(out), [1, 2, 3, 4]);

const buffer = memoryPool.acquire(Float64Array, 8);
memoryPool.release(buffer);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
