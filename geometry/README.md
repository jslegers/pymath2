# @pymath/geometry

Computational geometry: primitives, polygons, topology, shapes, geodesics, SDFs and meshes.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/geometry
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { Point2, Polygon } from '@pymath/geometry';

assert.equal(new Point2(0, 0).distanceTo([3, 4]), 5);
const square = new Polygon([[0, 0], [4, 0], [4, 4], [0, 4]]);
assert.ok(square);
```

## Import paths

`@pymath/geometry`, `@pymath/geometry/buffer`, `@pymath/geometry/geodesic`, `@pymath/geometry/mesh`, `@pymath/geometry/polygon`, `@pymath/geometry/primitives`, `@pymath/geometry/sdf`, `@pymath/geometry/shapes`, `@pymath/geometry/topology`

## Dependencies

- Uses: no other packages.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [geometry](docs/guides/geometry.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
