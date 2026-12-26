/** Geometry-to-geometry set operations backed by the overlay engine. */
import { overlayPolygons } from './engine/overlay.js';
import { asAreal, unionPolygonSets } from './engine/table.js';
import { asGeometry } from './shapely.js';

function polygonList(value) {
  const g = asGeometry(value);
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  if (g.type === 'GeometryCollection') return unionPolygonSets(g.geometries.map(polygonList));
  throw new TypeError(`overlay requires polygonal geometry, got ${g.type}`);
}

function run(a, b, operation, options) {
  return asGeometry(asAreal(overlayPolygons(polygonList(a), polygonList(b), operation, options)));
}

export const intersection = (a, b, options) => run(a, b, 'intersection', options);
export const union = (a, b, options) => run(a, b, 'union', options);
export const difference = (a, b, options) => run(a, b, 'difference', options);
export const symmetricDifference = (a, b, options) => run(a, b, 'symmetricDifference', options);
/** Union of many polygonal geometries in a single arrangement. */
export const unaryUnion = (geometries, options) =>
  asGeometry(asAreal(unionPolygonSets(Array.from(geometries, polygonList), options)));
/** Re-node self-intersecting polygons; areas with non-zero winding are kept. */
export const makeValid = (geometry, options) => run(geometry, { type: 'MultiPolygon', coordinates: [] }, 'union', options);
