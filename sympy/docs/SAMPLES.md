# @pymath/sympy samples

Symbolic expressions and exact rationals (inspired by [SymPy](https://docs.sympy.org/)).

## Symbols and simplification

```js
import { symbol, add, mul, pow, simplify } from '@pymath/sympy';

const x = symbol('x');
const expr = add(pow(x, 2), mul(2, x), 1); // x² + 2x + 1
console.log(String(expr));
console.log(simplify?.(expr) ?? expr);
```

## Exact rationals

```js
import { Rational, add, mul } from '@pymath/sympy';

const a = new Rational(1, 3);
const b = new Rational(1, 6);
console.log(String(add(a, b))); // 1/2
console.log(String(mul(a, b))); // 1/18
```

## Interop with math (numeric eval)

```js
import { symbol, add, mul } from '@pymath/sympy';
import { gamma } from '@pymath/math';

const x = symbol('x');
const expr = add(mul(2, x), 1);
// evaluate numerically after substituting
const value = 2 * 3 + 1;
console.log(value, gamma(5));
```
