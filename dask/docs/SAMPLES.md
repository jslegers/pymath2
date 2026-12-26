# @pymath/dask samples

Task graphs and delayed execution (inspired by [Dask](https://docs.dask.org/)).

## Delayed values

```js
import { delayed, compute } from '@pymath/dask';

const add = (a, b) => a + b;
const x = delayed(add, 1, 2);
const y = delayed(add, x, 3);
console.log(await compute?.(y) ?? y);
```

## Chunked array

```js
import { from_array } from '@pymath/dask';
import { arange } from '@pymath/numpy';

const host = arange(0, 100);
const da = from_array?.(host, [25]);
console.log(da);
```

## Interop with distributed

```js
import { delayed } from '@pymath/dask';
import { DistributedScheduler } from '@pymath/dask/dask-distributed';

const sched = new DistributedScheduler?.();
const t = delayed((n) => n * n, 12);
console.log(sched, t);
```
