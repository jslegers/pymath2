# @pymath/interop samples

Bridges between arrays, tables, shared storage, and Python-style namespaces.

## Array ↔ DataFrame

```js
import { array } from '@pymath/numpy';
import { DataFrame } from '@pymath/pandas';
import { toDataFrame, toArray } from '@pymath/interop';

const a = array([[1, 2], [3, 4]]);
const df = toDataFrame?.(a, { columns: ['x', 'y'] })
  ?? new DataFrame({ x: [1, 3], y: [2, 4] });
const back = toArray?.(df) ?? array([df.get('x'), df.get('y')]);
console.log(df, back);
```

## Shared storage column → Series

```js
import { Column } from '@pymath/storage';
import { Series } from '@pymath/pandas';

const col = Column.fromValues([1.5, null, 3.25], 'float64');
const s = new Series(col.toArray?.() ?? [1.5, null, 3.25], { name: 'v' });
console.log(s);
```

## Umbrella namespace

```js
import { numpy, pandas, scipy } from '@pymath/interop';
// or from the pymath umbrella package:
// import * as pymath from 'pymath';

const x = numpy.array([1, 2, 3]);
const df = new pandas.DataFrame({ x: x.toArray() });
console.log(df, scipy.stats);
```
