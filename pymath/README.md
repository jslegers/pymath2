# pymath

The umbrella package: one install that re-exports every @pymath library under the familiar `pymath` import paths.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install pymath
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import math, { np, DataFrame, geometry } from 'pymath';

assert.equal(math.hypot(3, 4), 5);
assert.equal(np.sum([1, 2, 3]), 6);
assert.equal(new DataFrame([{ x: 1 }]).length, 1);
assert.ok(geometry.Point2);
```

## Import paths

`pymath`, `pymath/node`, `pymath/numpy`, `pymath/worker`, `pymath/worker/node`, `pymath/pandas`, `pymath/dataframe`, `pymath/serialization`, `pymath/performance`, `pymath/webgpu`, `pymath/accel`, `pymath/wasm`, `pymath/numeric-tricks`, `pymath/jax`, `pymath/cupy`, `pymath/xarray`, `pymath/zarr`, `pymath/dask`, `pymath/sympy`, `pymath/jit`, `pymath/cuda`, `pymath/zarr-codecs`, `pymath/dask-distributed`, `pymath/out-of-core`, `pymath/advanced`, `pymath/arrow`, `pymath/storage`, `pymath/compat`, `pymath/table-ops`, `pymath/io`, `pymath/node/io`, `pymath/distributed`, `pymath/parquet`, `pymath/raft`, `pymath/polars`, `pymath/scipy`, `pymath/geometry`

## Dependencies

- Uses: `@pymath/accel`, `@pymath/dask`, `@pymath/distributed`, `@pymath/geometry`, `@pymath/interop`, `@pymath/io`, `@pymath/kernels`, `@pymath/math`, `@pymath/numpy`, `@pymath/pandas`, `@pymath/polars`, `@pymath/runtime`, `@pymath/scipy`, `@pymath/storage`, `@pymath/sympy`, `@pymath/xarray`, `@pymath/zarr`.
- Used by: applications only.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [ecosystem](docs/guides/ecosystem.md), carried over from pymath 1.x.
- [ECOSYSTEM-JAX-XARRAY-DASK-SYMPY](docs/guides/ECOSYSTEM-JAX-XARRAY-DASK-SYMPY.md), carried over from pymath 1.x.
- [XLA-CUDA-ZARR-DASK-CAS](docs/guides/XLA-CUDA-ZARR-DASK-CAS.md), carried over from pymath 1.x.
- [PYTHON-TO-JAVASCRIPT-EXAMPLES](docs/guides/PYTHON-TO-JAVASCRIPT-EXAMPLES.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
