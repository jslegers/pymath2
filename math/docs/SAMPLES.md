# @pymath/math samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import math, { Complex, integrate, statistics } from '@pymath/math';

assert.equal(math.factorial(5), 120);
assert.equal(math.hypot(3, 4), 5);
assert.equal(new Complex(3, 4).abs(), 5);
assert.ok(Math.abs(integrate(x => x * x, 0, 3) - 9) < 1e-8);
assert.equal(statistics.median([3, 1, 2]), 2);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
