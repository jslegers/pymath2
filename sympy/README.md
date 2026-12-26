# @pymath/sympy

SymPy-inspired symbolic expressions and exact rationals.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/sympy
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { Rational, symbols, diff } from '@pymath/sympy';

const [x] = symbols('x');
assert.ok(diff(x.pow(3), 'x'));
assert.ok(new Rational(1, 3).add(new Rational(1, 6)));
```

## Import paths

`@pymath/sympy`, `@pymath/sympy/sympy`

## Dependencies

- Uses: no other packages.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.

- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
