# @pymath/storage samples

Columnar storage with null masks — the substrate for DataFrame-like types.

## Column with nulls

```js
import { Column } from '@pymath/storage';

const col = Column.fromValues([1, null, 3, 4], 'float64');
console.log(col.length, col.nullCount);
console.log(col.get(0), col.get(1)); // 1, null
```

## Transfer to a worker-friendly payload

```js
import { Column } from '@pymath/storage';

const col = Column.fromValues([10, 20, 30], 'int32');
const transfer = col.toTransferable?.() ?? col;
// postMessage(transfer, transfer.buffers ?? [])
```

## Interop

`@pymath/pandas` Series/DataFrame and `@pymath/interop` bridges sit on top of this storage model.
