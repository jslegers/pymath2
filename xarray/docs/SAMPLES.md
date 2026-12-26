# @pymath/xarray samples

Labelled n-dimensional arrays (inspired by [xarray](https://docs.xarray.dev/)).

## DataArray with coords

```js
import { DataArray, DataArray_from } from '@pymath/xarray';
import { array, linspace } from '@pymath/numpy';

const temps = array([15.2, 16.1, 14.8, 13.5]);
const time = linspace(0, 3, 4);
const da = DataArray_from(temps, ['time'], { time: time.toArray() });
console.log(da);
```

## Interop with pandas

```js
import { DataArray_from } from '@pymath/xarray';
import { DataFrame } from '@pymath/pandas';
import { array } from '@pymath/numpy';

const da = DataArray_from(array([1, 2, 3]), ['x'], { x: ['a', 'b', 'c'] });
const df = new DataFrame({ x: ['a', 'b', 'c'], v: [1, 2, 3] });
console.log(da, df);
```
