# @pymath/zarr samples

## Chunked array + region get/set

```js
import { create, get, set, slice } from '@pymath/zarr';

const z = create([4, 4], { chunks: [2, 2] });
z.fromArray(Float64Array.from({ length: 16 }, (_, i) => i));
console.log([...get(z, [1, null]).data]);
set(z, [slice(0, 2), slice(0, 2)], new Float64Array([9, 9, 9, 9]));
```

## Groups

```js
import { MemoryStore, createGroup } from '@pymath/zarr';

const store = new MemoryStore();
const root = createGroup(store, '', { version: 1 });
root.createArray('x', [10], { chunks: [5] }).fromArray(Float64Array.from({ length: 10 }, (_, i) => i));
```

## FetchStore (HTTP)

```js
import { FetchStore, openAsync } from '@pymath/zarr';

const store = new FetchStore('https://example.com/data.zarr');
// const arr = await openAsync(store, { kind: 'array', path: '' });
```
