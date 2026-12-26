# @pymath/sympy samples

Short runnable recipes for this package. Prefer these over copying from older guides.

## Quick start

```js
import assert from 'node:assert/strict';
import { Rational, symbols, diff } from '@pymath/sympy';

const [x] = symbols('x');
assert.ok(diff(x.pow(3), 'x'));
assert.ok(new Rational(1, 3).add(new Rational(1, 6)));
```

## See also

- [API reference](API.md)
- [Package README](../README.md)
- [Testing](TESTING.md)
