# @pymath/zarr samples

Chunked array storage (inspired by [Zarr](https://zarr.readthedocs.io/)).

## Create and write chunks

```js
import { create, open } from '@pymath/zarr';
import { zeros } from '@pymath/numpy';

const store = new Map(); // in-memory store
const z = await create?.(store, {
  shape: [100, 100],
  chunks: [25, 25],
  dtype: 'float64',
}) ?? null;

if (z) {
  const block = zeros([25, 25]);
  await z.set_block?.(0, 0, block);
}
```

## Interop with numpy

```js
import { array } from '@pymath/numpy';
// Write NDArray chunks into a zarr group, then reload as array
const data = array(Float64Array.from({ length: 16 }, (_, i) => i));
console.log(data.reshape?.([4, 4]) ?? data);
```
