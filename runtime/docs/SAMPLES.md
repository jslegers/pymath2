# @pymath/runtime samples

Worker pools and memory profiling for browser and Node.js.

## Worker pool map

```js
import { WorkerPool } from '@pymath/runtime';

const pool = new WorkerPool?.({ size: 2 });
const results = await pool?.map?.(
  (x) => x * x,
  [1, 2, 3, 4, 5],
);
console.log(results);
await pool?.destroy?.();
```

## Profile a numpy workload

```js
import { array, matmul } from '@pymath/numpy';
import { profileMemory } from '@pymath/runtime';

const A = array(Float64Array.from({ length: 64 * 64 }, () => Math.random()));
const B = array(Float64Array.from({ length: 64 * 64 }, () => Math.random()));
const stats = await profileMemory?.(async () => {
  matmul(A.reshape?.([64, 64]) ?? A, B.reshape?.([64, 64]) ?? B);
});
console.log(stats);
```
