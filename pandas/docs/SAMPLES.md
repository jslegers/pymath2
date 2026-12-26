# @pymath/pandas samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas';

const sales = new DataFrame([{ region: 'north', revenue: 120 }, { region: 'south', revenue: 90 }]);
assert.equal(sales.get('revenue').sum(), 210);
assert.deepEqual(sales.sortValues('revenue').get('region').toArray(), ['south', 'north']);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
