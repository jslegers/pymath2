# @pymath/util samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { LRUCache, retry, ensure, InvalidArgumentError } from '@pymath/util';

const cache = new LRUCache(2);
cache.set('a', 1).set('b', 2);
cache.get('a');
cache.set('c', 3);
assert.deepEqual([...cache.keys()], ['a', 'c']);

assert.equal(await retry(async attempt => { if (attempt < 2) throw new Error('flaky'); return attempt; }, { delay: 1 }), 2);
assert.throws(() => ensure(false, 'x must be positive'), InvalidArgumentError);
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
