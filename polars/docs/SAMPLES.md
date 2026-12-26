# @pymath/polars samples

Polars-inspired lazy API (aligned with [nodejs-polars](https://github.com/pola-rs/nodejs-polars) naming).
Backends are **internal**: WebAssembly → pure JavaScript (WebGPU when available). No native N-API addon.

## Init the fastest available backend

```js
import { initPolars, getPolarsBackend, polars } from '@pymath/polars';

await initPolars('auto'); // webgpu | wasm | js
console.log(getPolarsBackend());
```

## Lazy filter + select (nodejs-polars style)

```js
import { fromRecords, col, lazy, initPolars } from '@pymath/polars';

await initPolars('auto');

const df = fromRecords([
  { name: 'Ada', score: 98 },
  { name: 'Grace', score: 95 },
  { name: 'Alan', score: 88 },
]);

const out = lazy(df)
  .filter(col('score').gt(90))
  .select(col('name'), col('score'))
  .collect();
console.log(out);
```

## Aggregations (WASM-accelerated sum/mean when available)

```js
import { fromRecords, col, lazy, initPolars } from '@pymath/polars';

await initPolars('wasm'); // or 'js' to force pure JavaScript

const df = fromRecords([
  { group: 'a', v: 1 },
  { group: 'a', v: 3 },
  { group: 'b', v: 10 },
]);

const totals = lazy(df)
  .groupBy('group')
  .agg({ v: 'sum' })
  .collect();
console.log(totals);
```

## Read CSV + join with @pymath/pandas interop

```js
import { readCsv, lazy, col, initPolars } from '@pymath/polars';
import { DataFrame, merge } from '@pymath/pandas';

await initPolars('auto');

const people = readCsv('id,name\n1,Ada\n2,Grace\n');
const scores = new DataFrame({ id: [1, 2], score: [98, 95] });
const joined = merge(people, scores, { on: 'id' });
console.log(lazy(joined).filter(col('score').ge(95)).collect());
```

## Force pure JS (e.g. restricted CSP / no WASM)

```js
import { initPolars, getPolarsBackend } from '@pymath/polars';

await initPolars('js');
console.log(getPolarsBackend()); // 'js'
```
