# @pymath/accel samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { acceleratedSum } from '@pymath/accel';

assert.equal(await acceleratedSum(Float64Array.of(1, 2, 3), { backend: 'cpu' }), 6);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
