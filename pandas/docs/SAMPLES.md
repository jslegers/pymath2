# @pymath/pandas samples

pandas-inspired Series and DataFrame (inspired by [pandas](https://pandas.pydata.org/docs/)).

## DataFrame from records

```js
import { DataFrame, Series } from '@pymath/pandas';

const df = new DataFrame({
  name: ['Ada', 'Grace', 'Alan'],
  year: [1815, 1906, 1912],
});
console.log(df.columns, df.shape);
console.log(df.get('name'));
```

## Filter, select, describe

```js
import { DataFrame } from '@pymath/pandas';

const df = new DataFrame({
  city: ['Antwerp', 'Bruges', 'Ghent'],
  pop: [530000, 118000, 265000],
});
const big = df.query?.('pop > 200000') ?? df; // API may expose filter helpers
console.log(df.get('pop'));
```

## Merge / concat

```js
import { DataFrame, merge, concat } from '@pymath/pandas';

const left = new DataFrame({ id: [1, 2], val: ['a', 'b'] });
const right = new DataFrame({ id: [2, 3], extra: [10, 20] });
const joined = merge(left, right, { on: 'id', how: 'inner' });
const stacked = concat([left, right], { ignoreIndex: true });
console.log(joined, stacked);
```

## Interop with numpy + io

```js
import { DataFrame } from '@pymath/pandas';
import { array, mean } from '@pymath/numpy';
import { encodeDataFrameJSON, decodeDataFrameJSON } from '@pymath/io';

const df = new DataFrame({ x: [1, 2, 3, 4], y: [10, 20, 30, 40] });
const x = array(df.get('x'));
console.log(mean(x));

const json = encodeDataFrameJSON(df);
const back = decodeDataFrameJSON(json);
console.log(back);
```
