# @pymath/runtime samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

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

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
