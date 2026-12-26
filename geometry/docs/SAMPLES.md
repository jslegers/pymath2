# @pymath/geometry samples

Computational geometry, geodesy, and vector file I/O.

## Primitives and distance

```js
import { Point, distance, boundingBox } from '@pymath/geometry';

const a = { x: 0, y: 0 };
const b = { x: 3, y: 4 };
console.log(distance(a, b)); // 5
console.log(boundingBox([a, b, { x: -1, y: 2 }]));
```

## Polygon area / contains

```js
import { polygonArea, pointInPolygon } from '@pymath/geometry';

const ring = [
  [0, 0], [4, 0], [4, 3], [0, 3], [0, 0],
];
console.log(polygonArea(ring));
console.log(pointInPolygon([2, 1], ring));
```

## Shapefile / GeoPackage via @pymath/io SQLite

```js
import { writeVector, readVector, listVectorLayers } from '@pymath/geometry';

const fc = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Antwerp' },
      geometry: { type: 'Point', coordinates: [4.4025, 51.2194] },
    },
  ],
};

// GeoPackage uses @pymath/io/sqlite (native on Node ≥22.5, pure-JS compat otherwise)
const gpkgBytes = await writeVector(null, fc, { format: 'gpkg', layer: 'cities' });
const layers = await listVectorLayers(gpkgBytes);
console.log(layers);
const back = await readVector(gpkgBytes, { format: 'gpkg' });
console.log(back.features[0].properties);
```

## Geodesics

```js
import { geodesicDistance } from '@pymath/geometry';

// approximate great-circle distance (metres) between two WGS84 points
console.log(geodesicDistance([4.35, 50.85], [4.40, 51.22])); // Brussels → Antwerp-ish
```
