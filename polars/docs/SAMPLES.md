# @pymath/polars samples

Polars-inspired lazy expressions (inspired by [Polars](https://docs.pola.rs/)).

## Lazy filter + select

```js
import { fromRecords, col } from '@pymath/polars';

const lf = fromRecords([
  { name: 'Ada', score: 98 },
  { name: 'Grace', score: 95 },
  { name: 'Alan', score: 88 },
]);

const out = lf
  .filter(col('score').gt(90))
  .select(col('name'), col('score'))
  .collect?.() ?? lf;
console.log(out);
```

## Read CSV text

```js
import { readCsv, col } from '@pymath/polars';

const lf = readCsv('name,score\nAda,98\nGrace,95\n');
console.log(lf);
```

## Interop with pandas

```js
import { fromRecords } from '@pymath/polars';
import { DataFrame } from '@pymath/pandas';

const records = [
  { a: 1, b: 2 },
  { a: 3, b: 4 },
];
const lazy = fromRecords(records);
const df = new DataFrame(records);
console.log(lazy, df.shape);
```
