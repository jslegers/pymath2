# @pymath/math

Python-`math`-style scalar functions, complex numbers, integration, interpolation, statistics and numeric tricks.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/math
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import math, { Complex, integrate, statistics } from '@pymath/math';

assert.equal(math.factorial(5), 120);
assert.equal(math.hypot(3, 4), 5);
assert.equal(new Complex(3, 4).abs(), 5);
assert.ok(Math.abs(integrate(x => x * x, 0, 3) - 9) < 1e-8);
assert.equal(statistics.median([3, 1, 2]), 2);
```

## Import paths

`@pymath/math`, `@pymath/math/integer`, `@pymath/math/floating`, `@pymath/math/python-math`, `@pymath/math/complex`, `@pymath/math/integration`, `@pymath/math/interpolation`, `@pymath/math/statistics`, `@pymath/math/numeric-tricks`, `@pymath/math/scalar`

## Dependencies

- Uses: no other packages.
- Used by: `@pymath/numpy`, `@pymath/accel`, `@pymath/interop`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [math](docs/guides/math.md), carried over from pymath 1.x.
- [MATH-API](docs/guides/MATH-API.md), carried over from pymath 1.x.
- [numeric-tricks](docs/guides/numeric-tricks.md), carried over from pymath 1.x.
- [NUMERIC-TRICKS](docs/guides/NUMERIC-TRICKS.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
