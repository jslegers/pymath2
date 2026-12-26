# @pymath/kernels samples

Typed-array CPU kernels used under `@pymath/numpy` and `@pymath/accel`.

## Matrix multiply on Float64Array

```js
import { matmul } from '@pymath/kernels';

// 2x3 · 3x2 → 2x2
const a = new Float64Array([1, 2, 3, 4, 5, 6]);
const b = new Float64Array([1, 0, 0, 1, 1, 1]);
const out = new Float64Array(4);
matmul(a, 2, 3, b, 3, 2, out);
console.log([...out]);
```

## Backend registry

```js
import { getBackend, listBackends } from '@pymath/kernels';

console.log(listBackends());
const cpu = getBackend('cpu');
```

## Interop with numpy

High-level `numpy.dot` / `matmul` routes through these kernels when no accelerator is registered. Prefer `@pymath/numpy` unless you need raw buffers.
