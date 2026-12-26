# @pymath/util samples

Helpers shared across the pymath family (errors, caching, async control).

## Ensure + typed errors

```js
import { ensure, InvalidArgumentError, isPymathError } from '@pymath/util';

function sqrtPositive(x) {
  ensure(typeof x === 'number' && x >= 0, 'x must be a non-negative number', InvalidArgumentError);
  return Math.sqrt(x);
}

try {
  sqrtPositive(-1);
} catch (e) {
  console.log(isPymathError(e), e.name); // true, InvalidArgumentError
}
```

## LRU cache (memoize expensive pure work)

```js
import { LRUCache } from '@pymath/util';

const cache = new LRUCache(128);
function fib(n) {
  if (n < 2) return n;
  const hit = cache.get(n);
  if (hit !== undefined) return hit;
  const v = fib(n - 1) + fib(n - 2);
  cache.set(n, v);
  return v;
}
console.log(fib(30));
```

## Retry, timeout, debounce

```js
import { retry, withTimeout, debounce } from '@pymath/util';

const data = await retry(
  () => fetch('https://example.com/api').then(r => r.json()),
  { attempts: 3, delay: 50, factor: 2 },
);

await withTimeout(Promise.resolve(42), 1000);

const onResize = debounce(() => console.log('resized'), 100);
```

## Interop note

`@pymath/util` is a leaf dependency: almost every other `@pymath/*` package uses these errors and helpers. You rarely import it from application code unless you are writing a new component.
