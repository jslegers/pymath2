# @pymath/numpy samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import np from '@pymath/numpy';

const a = np.array([[1, 2], [3, 4]]);
assert.deepEqual(np.add(a, [10, 20]).toArray(), [[11, 22], [13, 24]]);
assert.equal(np.sum(a), 10);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
