# @pymath/geometry

Computational geometry: primitives, polygons, topology, shapes, geodesics, SDFs, meshes, and native JavaScript GeoPackage / Shapefile I/O.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/geometry
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Core geometry operations and Shapefile byte codecs support Node.js and modern browsers. GeoPackage operations require Node.js >=22.5 because they use the built-in `node:sqlite` engine through `@pymath/io`.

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

`@pymath/geometry`, `@pymath/geometry/buffer`, `@pymath/geometry/geodesic`, `@pymath/geometry/mesh`, `@pymath/geometry/polygon`, `@pymath/geometry/primitives`, `@pymath/geometry/sdf`, `@pymath/geometry/shapes`, `@pymath/geometry/shapely`, `@pymath/geometry/topology`

## Dependencies

- Uses: `@pymath/io` for shared SQLite storage; Shapefile codecs are implemented in JavaScript.
- Used by: `pymath`.

## Vector file I/O (GeoPackage and Shapefile)

The `@pymath/geometry/vector-io` entry point reads and writes GeoJSON FeatureCollections using JavaScript. Shapefile byte APIs also work in modern browsers. GeoPackage operations use the general-purpose `@pymath/io` SQLite storage API backed by Node.js `node:sqlite` (Node >=22.5). There is no Python, Fiona, GDAL, subprocess, or `sql.js` runtime dependency.

```js
import { readVector, writeVector, listVectorLayers } from '@pymath/geometry/vector-io';
const featureCollection = { type: 'FeatureCollection', features: [] };

// Node.js: filesystem paths. Shapefile output creates .shp, .shx, .dbf, .prj and .cpg.
// await writeVector('./cities.gpkg', featureCollection, { layer: 'cities', crs: 'EPSG:4326' });
// const cities = await readVector('./cities.gpkg', { layer: 'cities' });
// console.log(await listVectorLayers('./cities.gpkg'));
// await writeVector('./cities.shp', featureCollection, { crs: 'EPSG:4326' });
// const shapeData = await readVector('./cities.shp');
```

GeoPackage reads and writes are Node.js-only. Shapefiles are multi-file datasets: pass `{ shp, dbf, prj }` byte parts to read, and `writeVector({ format: 'shp' }, collection)` returns the component byte arrays. The caller can save those parts or package them into a ZIP.

Shapefile output supports Point, MultiPoint, LineString, MultiLineString and Polygon (XY coordinates); DBF attribute names are limited to 10 characters by the format. GeoPackage supports the GeoJSON geometry types in 2D and stores CRS identifiers. Coordinate reprojection is not performed: coordinates must already be in the requested CRS. GeoPackage reads and writes are asynchronous because the SQLite adapter stages database files in a temporary directory.

## Shapely-inspired planar geometry

The package includes a pure-JavaScript GeoJSON geometry model and common Shapely-style operations. Import the full geometry model from `@pymath/geometry/shapely`; the main package also exports the classes as `Point`, `LineString`, `GeoPolygon`, etc. (`Polygon` remains the existing polygon class for backwards compatibility).

```js
import { Point, LineString, Polygon, distance, intersects, convexHull,
  simplify, lineInterpolatePoint, buffer } from '@pymath/geometry/shapely';

const site = new Polygon([[[0,0],[4,0],[4,4],[0,4],[0,0]]]);
const sensor = new Point([2,2]);
console.log(site.area, site.centroid, site.contains(sensor));
console.log(distance(sensor, new Point([8,2])));
console.log(convexHull(new LineString([[0,0],[2,1],[4,0]])));
console.log(buffer(sensor, 10));
```

Supported features include Point, MultiPoint, LineString, LinearRing, MultiLineString, Polygon (including interior rings), MultiPolygon, and GeometryCollection; bounds, area, length, centroid, distance, nearest points, spatial predicates, convex hull, simplification, line interpolation/projection, boundary, envelope, representative points, orientation, segmentization, snapping, and point buffers and convex, hole-free polygon buffers.

These are planar XY operations, not geodesic calculations. Z/M ordinates are preserved in coordinates where possible but do not participate in measurements or predicates. This is a useful Shapely-inspired subset, not a complete replacement for GEOS/Shapely: general polygon overlay (`union`, `difference`, `intersection`), robust make-valid, arbitrary line buffering, and full topology guarantees are not implemented. Use projected coordinates for metric operations.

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

### Packaging the SQLite runtime



Run `npm run verify:sqljs-bundle` to verify that the JavaScript loader and WASM
binary are installed and that the package is configured to ship them. GeoPackage
operations report `PYMATH_SQLJS_UNAVAILABLE` with installation guidance if the
runtime is missing; Shapefile operations remain independent of SQLite.
