# @pymath/scipy samples

SciPy-inspired namespaces (inspired by [SciPy](https://docs.scipy.org/doc/scipy/)).

## Stats

```js
import { stats } from '@pymath/scipy';
import { array } from '@pymath/numpy';

const x = array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
console.log(stats.describe?.(x) ?? stats.tmean?.(x));
console.log(stats.pearsonr?.(x, x));
```

## Linear algebra

```js
import { linalg } from '@pymath/scipy';
import { array } from '@pymath/numpy';

const A = array([[3.0, 1.0], [1.0, 2.0]]);
console.log(linalg.inv?.(A) ?? linalg.det?.(A));
console.log(linalg.eig?.(A));
```

## Integrate + interpolate

```js
import { integrate, interpolate } from '@pymath/scipy';
import { linspace } from '@pymath/numpy';

const x = linspace(0, Math.PI, 50);
const y = x.toArray().map(Math.sin);
console.log(integrate.trapz?.(y, x.toArray()) ?? integrate.quad);

const f = interpolate.interp1d?.(x.toArray(), y, { kind: 'linear' });
if (f) console.log(f(1.0));
```

## FFT + signal

```js
import { fft, signal } from '@pymath/scipy';
import { array } from '@pymath/numpy';

const wave = array(Float64Array.from({ length: 64 }, (_, i) => Math.sin(2 * Math.PI * i / 16)));
console.log(fft.fft?.(wave));
console.log(signal.convolve?.(wave, array([0.25, 0.5, 0.25])));
```
