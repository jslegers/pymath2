# @pymath/numpy samples

NumPy-inspired n-dimensional arrays (inspired by [NumPy](https://numpy.org/doc/stable/)).

## Create and reshape

```js
import { array, arange, zeros, ones, linspace, reshape } from '@pymath/numpy';

const a = array([[1, 2, 3], [4, 5, 6]]);
console.log(a.shape, a.dtype);

const r = arange(0, 12);
console.log(reshape(r, [3, 4]).toArray());

const grid = linspace(0, 1, 5);
console.log(zeros([2, 3]).toArray(), ones([2, 2]).toArray());
```

## Linear algebra

```js
import { array, dot, matmul, transpose } from '@pymath/numpy';

const A = array([[1, 2], [3, 4]]);
const b = array([5, 6]);
console.log(dot(A, b).toArray());
console.log(matmul(A, transpose(A)).toArray());
```

## Broadcasting and reductions

```js
import { array, add, multiply, sum, mean, std } from '@pymath/numpy';

const x = array([1, 2, 3, 4]);
const y = add(x, 10);
const z = multiply(x, y);
console.log(sum(z), mean(x), std(x));
```

## Random (seeded)

```js
import { Random } from '@pymath/numpy';

const rng = new Random(42);
console.log(rng.random([3]));
console.log(rng.normal(0, 1, [2, 2]));
```

## Interop → pandas / scipy / io

```js
import { array } from '@pymath/numpy';
import { DataFrame } from '@pymath/pandas';
import { encodeNPY, decodeNPY } from '@pymath/io';

const a = array([[1, 2], [3, 4]]);
const df = new DataFrame({ a: a.toArray().map(r => r[0]), b: a.toArray().map(r => r[1]) });
console.log(df.head?.() ?? df);

const bytes = encodeNPY(a);
const restored = decodeNPY(bytes);
console.log(restored.toArray());
```
