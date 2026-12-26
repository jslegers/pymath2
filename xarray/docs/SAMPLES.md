# @pymath/xarray samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { DataArray } from '@pymath/xarray';

const da = new DataArray([1, 2, 3, 4], { dims: ['time'] });
assert.ok(da);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
