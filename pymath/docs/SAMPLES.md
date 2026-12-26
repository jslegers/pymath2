# pymath samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import math, { np, DataFrame, geometry } from 'pymath';

assert.equal(math.hypot(3, 4), 5);
assert.equal(np.sum([1, 2, 3]), 6);
assert.equal(new DataFrame([{ x: 1 }]).length, 1);
assert.ok(geometry.Point2);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
