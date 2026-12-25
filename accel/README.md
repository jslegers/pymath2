# @pymath/accel

Optional acceleration: WebGPU, Rust/WebAssembly, CUDA adapter hooks, JIT tracing and device arrays.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/accel
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { acceleratedSum } from '@pymath/accel';

assert.equal(await acceleratedSum(Float64Array.of(1, 2, 3), { backend: 'cpu' }), 6);
```

## Import paths

`@pymath/accel`, `@pymath/accel/webgpu`, `@pymath/accel/wasm`, `@pymath/accel/accel`, `@pymath/accel/cuda`, `@pymath/accel/jit`, `@pymath/accel/device-array`, `@pymath/accel/torch`, `@pymath/accel/jax`, `@pymath/accel/tensorflow`

## Dependencies

- Uses: `@pymath/kernels`, `@pymath/math`, `@pymath/numpy`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [accel](docs/guides/accel.md), carried over from pymath 1.x.
- [ACCEL-WEBGPU-WASM](docs/guides/ACCEL-WEBGPU-WASM.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
