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

## Geodesy

Points are `[longitude, latitude]` in degrees and distances are metres. The module also offers reference ellipsoids, Earth-centred conversion, UTM / UPS / Web Mercator projections, great-circle and rhumb-line navigation, Vincenty ellipsoidal geodesics, auxiliary latitudes, local ENU frames and spherical polygon area. No datum transformations are applied. All routines are pure numeric JavaScript and therefore work on both frontend and backend; the same formulas can be evaluated on GPU shaders.

```js
import assert from 'node:assert/strict';
import { toUTM, fromUTM, rhumbDistance, vincentyInverse, toUPS } from '@pymath/geometry';

const brussels = [4.35, 50.85];
const utm = toUTM(brussels);
assert.equal(utm.zone, 31);
assert.ok(Math.abs(fromUTM(utm)[0] - 4.35) < 1e-8);
assert.ok(rhumbDistance(brussels, [4.40, 51.22]) > 40_000);

const inv = vincentyInverse(brussels, [4.40, 51.22]);
assert.ok(inv.distance > 40_000 && inv.initialBearing < 10);

const ups = toUPS([0, 89]);
assert.equal(ups.hemisphere, 'N');
```

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [geometry](docs/guides/geometry.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
