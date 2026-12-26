# @pymath/numpy samples

NumPy-inspired arrays with **internal** multi-backend acceleration (architecture inspired by [numpy-ts](https://github.com/dupontcyborg/numpy-ts)).

Backends (no external packages): **WebAssembly** → **WebGPU** (capability) → **pure JavaScript**.

## Init backend

```js
import { initNumpy, getNumpyBackend, array, add, multiply, sum } from '@pymath/numpy';

await initNumpy('auto');  // wasm | js | webgpu+wasm
console.log(getNumpyBackend());

// Force pure JS (e.g. locked-down CSP without WASM):
// await initNumpy('js');
```

## Element-wise ops (WASM when available)

```js
import { initNumpy, array, add, multiply, sum } from '@pymath/numpy';

await initNumpy('wasm');

const a = array([1, 2, 3, 4]);
const b = array([10, 20, 30, 40]);
console.log(add(a, b).toArray());      // [11, 22, 33, 44]
console.log(multiply(a, b).toArray()); // [10, 40, 90, 160]
console.log(sum(a));                   // 10
```

## Linear algebra + interop

```js
import { initNumpy, array, matmul, transpose } from '@pymath/numpy';
import { DataFrame } from '@pymath/pandas';

await initNumpy('auto');

const A = array([[1, 2], [3, 4]]);
const B = matmul(A, transpose(A));
const df = new DataFrame({
  x: A.toArray().map(r => r[0]),
  y: A.toArray().map(r => r[1]),
});
console.log(B.toArray(), df.shape);
```
