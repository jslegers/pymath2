# @pymath/accel samples

Optional acceleration: WebGPU, WASM, CUDA hooks, device arrays, JIT.

## Detect devices

```js
import { listDevices, getDevice } from '@pymath/accel';

console.log(listDevices?.() ?? ['cpu']);
const dev = getDevice?.('cpu');
```

## Device array from numpy

```js
import { array } from '@pymath/numpy';
import { DeviceArray } from '@pymath/accel';

const host = array([1, 2, 3, 4]);
const onDev = DeviceArray?.from?.(host) ?? host;
console.log(onDev);
```

## JIT-traced matmul path

```js
import { array, matmul } from '@pymath/numpy';
import { jit } from '@pymath/accel';

const mm = jit?.((a, b) => matmul(a, b)) ?? matmul;
const A = array([[1, 2], [3, 4]]);
const B = array([[5, 6], [7, 8]]);
console.log(mm(A, B).toArray());
```

Accelerators plug into `@pymath/kernels` backend selection; high-level numpy code stays the same.
