# @pymath/numpy

NumPy-inspired n-dimensional arrays with internal WASM/WebGPU backends and pure-JS fallback, linear algebra, FFT and masked arrays.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/numpy
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import np from '@pymath/numpy';

const a = np.array([[1, 2], [3, 4]]);
assert.deepEqual(np.add(a, [10, 20]).toArray(), [[11, 22], [13, 24]]);
assert.equal(np.sum(a), 10);
```

## Import paths

`@pymath/numpy`, `@pymath/numpy/ndarray`, `@pymath/numpy/advanced`, `@pymath/numpy/matrix`, `@pymath/numpy/fft`, `@pymath/numpy/blocked-factorization`

## Dependencies

- Uses: `@pymath/kernels`, `@pymath/math`.
- Used by: `@pymath/io`, `@pymath/scipy`, `@pymath/accel`, `@pymath/xarray`, `@pymath/interop`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [numpy](docs/guides/numpy.md), carried over from pymath 1.x.
- [NUMPY-API](docs/guides/NUMPY-API.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)


## Backends

Inspired by [numpy-ts](https://github.com/dupontcyborg/numpy-ts) dispatch (WASM kernels + JS fallback), fully internalized:

| Backend | When | Kernels |
| --- | --- | --- |
| **wasm** | `WebAssembly` available | `sum_f64`, `add_f64`, `mul_f64` (embedded) |
| **webgpu** | `navigator.gpu` | capability path |
| **js** | always | pure JavaScript |

```js
import { initNumpy, getNumpyBackend } from '@pymath/numpy';
await initNumpy('auto');
console.log(getNumpyBackend());
```
