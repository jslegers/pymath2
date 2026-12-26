# @pymath/interop samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { seriesToNDArray } from '@pymath/interop';
import { Series } from '@pymath/pandas';

assert.deepEqual(seriesToNDArray(new Series([5, 6, 7])).toArray(), [5, 6, 7]);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
