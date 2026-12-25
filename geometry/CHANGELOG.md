# Changelog

## 2.0.0

- First release as a standalone package, split from pymath 1.20.0. Source code was moved with import paths rewritten; behaviour is unchanged.

## Unreleased

- Added reference ellipsoids, Earth-centred conversion, UTM, Web Mercator, great-circle and rhumb-line destinations, cross-track distance and spherical polygon area, written from public formulas and checked against pyproj.
- Geodesy utilities drawn from GeographicLib / PROJ algorithms (pure JS, frontend + backend, CPU- and GPU-friendly):
  - Full Vincenty inverse (`vincentyInverse`) and direct (`vincentyDestination`) returning distance + bearings.
  - Auxiliary latitudes (`reducedLatitude`, `conformalLatitude`, `authalicLatitude`) and radii of curvature (`primeVerticalRadius`, `meridionalRadius`).
  - Local topocentric ENU conversion (`geodeticToENU` / `enuToGeodetic`).
  - Universal Polar Stereographic (`toUPS` / `fromUPS`) for polar regions outside UTM.
