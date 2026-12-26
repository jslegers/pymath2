# @pymath/polars samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { lazy, col } from '@pymath/polars';

const out = lazy([{ x: 1 }, { x: 4 }]).filter(col('x').gt(2)).collect();
assert.equal(out.length, 1);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
