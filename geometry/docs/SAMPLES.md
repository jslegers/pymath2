# @pymath/geometry samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { Point2, Polygon } from '@pymath/geometry';

assert.equal(new Point2(0, 0).distanceTo([3, 4]), 5);
const square = new Polygon([[0, 0], [4, 0], [4, 4], [0, 4]]);
assert.ok(square);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
