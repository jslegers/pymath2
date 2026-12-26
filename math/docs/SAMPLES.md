# @pymath/math samples

Python-`math`-style scalars, plus integration and statistics helpers.

## Special functions and constants

```js
import { erf, erfc, gamma, lgamma, comb, perm, hypot, dist } from '@pymath/math';

console.log(erf(1), erfc(1));
console.log(gamma(5), lgamma(5)); // 24, ~3.178
console.log(comb(10, 3), perm(10, 3));
console.log(hypot(3, 4), dist([0, 0], [3, 4]));
```

## Integration (trapz / simpson style)

```js
import { trapz } from '@pymath/math';

const x = Float64Array.from({ length: 101 }, (_, i) => i / 100);
const y = Float64Array.from(x, t => Math.sin(Math.PI * t));
console.log(trapz(y, x)); // ≈ 2/π
```

## With @pymath/numpy arrays

```js
import { array, linspace } from '@pymath/numpy';
import { trapz } from '@pymath/math';

const x = linspace(0, 1, 200);
const y = array(x.toArray().map(t => Math.exp(-t * t)));
console.log(trapz(y.toArray(), x.toArray()));
```
