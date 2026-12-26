# @pymath/distributed samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { distributedGroupBy } from '@pymath/distributed';
import { DataFrame } from '@pymath/pandas';

const frame = new DataFrame([{ k: 'a', v: 1 }, { k: 'b', v: 2 }, { k: 'a', v: 3 }]);
const out = await distributedGroupBy(frame, 'k', { v: 'sum' });
assert.deepEqual(out.get('v_sum').toArray(), [4, 2]);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
