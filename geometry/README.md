# @pymath/geometry

Computational geometry: primitives, polygons, topology, shapes, geodesics, SDFs, meshes, and native JavaScript GeoPackage / Shapefile I/O.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/geometry
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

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

- Uses: `sql.js` for SQLite-backed GeoPackage files; Shapefile codecs are implemented in JavaScript.
- Used by: `pymath`.

## Vector file I/O (GeoPackage and Shapefile)

The `@pymath/geometry/vector-io` entry point reads and writes GeoJSON FeatureCollections using JavaScript in Node.js and modern browsers. It has no Python, Fiona, GDAL, or subprocess dependency. GeoPackage SQLite access uses the `sql.js` SQLite/WASM package; this is a regular npm dependency and runs in browsers and Node.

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

In browsers, pass GeoPackage bytes (`Uint8Array`, `ArrayBuffer`, or `Blob`) and set `format: 'gpkg'` when the source is not a path. Shapefiles are multi-file datasets: pass `{ shp, dbf, prj }` byte parts to read, and `writeVector({ format: 'shp' }, collection)` returns the component byte arrays. The caller can save those parts or package them into a ZIP.

Shapefile output supports Point, MultiPoint, LineString, MultiLineString and Polygon (XY coordinates); DBF attribute names are limited to 10 characters by the format. GeoPackage supports the GeoJSON geometry types in 2D and stores CRS identifiers. Coordinate reprojection is not performed: coordinates must already be in the requested CRS. GeoPackage browser and Node reads/writes are asynchronous because SQLite initialization is asynchronous.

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


## Spatial indexing and time-sampled data

The geometry package also exposes dependency-free utilities based on reusable
algorithms represented in the supplied `Source.zip` Core and DataSources
modules. These are native pymath2 implementations, not a bundled Cesium runtime.

```js
import {
  mortonEncode2D, mortonDecode2D, GeographicTilingScheme,
  BinaryHeap, SampledProperty, linearInterpolate
} from '@pymath/geometry';

const code = mortonEncode2D(120, 450);
const [x, y] = mortonDecode2D(code);

const tiles = new GeographicTilingScheme();
const tile = tiles.positionToTileXY([4.35, 50.85], 8);

const samples = new SampledProperty();
samples.addSample(0, 10).addSample(10, 30);
const value = samples.getValue(5); // 20
```

Added capabilities include 2D/3D Morton encoding, a comparator-driven binary
min-heap, geographic quadtree tile addressing, geographic bounds, linear,
cubic-Hermite and Lagrange interpolation, and mutable time-sampled scalar or
vector properties with configurable extrapolation.

## GeoDataFrame

`@pymath/geometry` also exports a GeoPandas-inspired `GeoDataFrame` and `GeoSeries`.
The active geometry column is stored alongside ordinary attributes, with CRS metadata,
GeoJSON conversion, bounding-box selection, a spatial index, spatial joins, nearest
joins, and grouped geometry collections.

```js
import { GeoDataFrame } from '@pymath/geometry';
const places = new GeoDataFrame([
  { name: 'A', geometry: { type: 'Point', coordinates: [4.35, 50.85] } }
], { crs: 'EPSG:4326' });
const projected = places.to_crs('EPSG:3857');
const features = places.toGeoJSONFeatureCollection();
```

Spatial predicates and measurements are planar XY operations. CRS transformations
currently support EPSG:4326 and EPSG:3857 only. `clip()` currently selects by the
mask geometry's bounding box; it does not calculate exact polygon intersections.
`dissolve()` groups features into GeometryCollections rather than computing a
boundary union.

## Overlay engine

Planar polygon overlay, predicates and spatial joins on shared columnar storage.

```js
import { GeometryColumn, spatialJoin, union } from '@pymath/geometry';

const square = (x, y, s) => ({ type: 'Polygon', coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] });
const zones = GeometryColumn.from([square(0, 0, 4), square(2, 2, 4)]);
const points = GeometryColumn.from([{ type: 'Point', coordinates: [3, 3] }]);
const pairs = spatialJoin(points, zones, { predicate: 'within' });
if (pairs.right.toArray().join() !== '0,1') throw new Error('unexpected join');
if (union(square(0, 0, 4), square(2, 2, 4)).type !== 'Polygon') throw new Error('unexpected union');
```

Coordinates are planar XY (Z is dropped) and are snapped to a binary grid of about 1/2^44 of the largest coordinate; pass `gridSize` to choose it. Overlays return areas only, not shared edges or points. Line geometries support `intersects`, and points against lines; other line predicates and line clipping are not implemented.
