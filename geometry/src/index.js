/** Computational geometry API. */
export * from './primitives.js';
export * from './topology.js';
export * from './polygon.js';
export * from './buffer.js';
export * from './geodesic.js';
export * from './mesh.js';
export * from './sdf.js';

export * from './shapes.js';
export * from './ellipsoids.js';
export * from './navigation.js';
export * from './projections.js';


// Shapely-inspired geometry classes and planar operations. `Polygon` remains
// the established polygon class from polygon.js; the GeoJSON model is also
// available as `GeoPolygon` and as `Polygon` from the ./shapely subpath.
export {
  Geometry, Point, MultiPoint, LineString, LinearRing, MultiLineString,
  Polygon as GeoPolygon, MultiPolygon, GeometryCollection, asGeometry,
  getCoordinates, getParts, bounds as geometryBounds, area as geometryArea,
  length as geometryLength, centroid as geometryCentroid, distance, intersects,
  contains, within, covers, touches, disjoint, equalsExact, isValid, isSimple,
  convexHull, simplify, lineLocatePoint, lineInterpolatePoint, nearestPoints,
  orient, buffer as geometryBuffer, boundary, envelope, representativePoint,
  reverse, segmentize, snap, isCCW
} from './shapely.js';

export * from './spatial.js';
export * from './temporal.js';

export { GeoDataFrame, GeoSeries, SpatialIndex, pointsFromXY } from './geodataframe.js';

export * from './operations.js';
export * from './engine/index.js';
