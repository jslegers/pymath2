## Unreleased

- Added Morton spatial encoding, a binary heap, geographic quadtree tiling, geographic bounds, interpolation algorithms, and time-sampled properties based on reusable concepts from the supplied Core/DataSources sources.

# Changelog

## Unreleased
- Replaced the Fiona/Python bridge with JavaScript GeoPackage and Shapefile codecs.
- Added browser byte-buffer APIs and retained Node filesystem path support.
- Added `sql.js` as the SQLite/WASM dependency for GeoPackage support; removed the Python bridge.


## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.

## Unreleased

- Added reference ellipsoids, Earth-centred conversion, UTM, Web Mercator, great-circle and rhumb-line destinations, cross-track distance and spherical polygon area, written from public formulas and checked against pyproj.
- Geodesy utilities drawn from GeographicLib / PROJ algorithms (pure JS, frontend + backend, CPU- and GPU-friendly):
  - Full Vincenty inverse (`vincentyInverse`) and direct (`vincentyDestination`) returning distance + bearings.
  - Auxiliary latitudes (`reducedLatitude`, `conformalLatitude`, `authalicLatitude`) and radii of curvature (`primeVerticalRadius`, `meridionalRadius`).
  - Local topocentric ENU conversion (`geodeticToENU` / `enuToGeodetic`).
  - Universal Polar Stereographic (`toUPS` / `fromUPS`) for polar regions outside UTM.
- Added a Node-only Fiona adapter for GeoPackage and Shapefile I/O (superseded in the current unreleased version by the browser- and Node-compatible JavaScript implementation).

## Unreleased

- Added a native JavaScript Shapely-inspired geometry model and planar operations: GeoJSON geometry classes, measurements, spatial predicates, convex hull, simplification, line interpolation/projection, nearest points, boundary/envelope, orientation, segmentization, snapping, and point/polygon buffers.
- Added the `@pymath/geometry/shapely` subpath and backwards-compatible aliases from the main entry point.
- Documented planar XY scope and unsupported GEOS/Shapely operations explicitly.
