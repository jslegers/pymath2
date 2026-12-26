# @pymath/storage samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { SharedStorage, promoteDtypes } from '@pymath/storage';

assert.equal(typeof SharedStorage, 'function');
assert.equal(promoteDtypes('int32', 'float64'), 'float64');
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
