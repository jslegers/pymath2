/**
 * Stable geometry compatibility entry point for the umbrella package.
 * Keep this allowlist explicit so new @pymath/geometry exports are reviewed
 * before they become part of the `pymath/geometry` public surface.
 */
export {
  Arc2D, Bounds2D, Circle2D, ComplexPolygon2D, ELLIPSOIDS,
  Ellipse2D, GeoPolygon, Geometry, GeometryCollection, LineSegment,
  LineString, LinearRing, Matrix4, Mesh, MultiLineString,
  MultiPoint, MultiPolygon, Point, Point2, Polygon,
  Polyline2D, Quaternion, SDF, Vector2, Vector3,
  asGeometry, authalicLatitude, boundary, bufferPolygon, conformalLatitude,
  contains, convexHull, covers, crossTrackDistance, disjoint,
  distance, ecefToGeodetic, enuToGeodetic, envelope, equalsExact,
  fromUPS, fromUTM, fromWebMercator, geodeticToECEF, geodeticToENU,
  geometryArea, geometryBounds, geometryBuffer, geometryCentroid, geometryLength,
  getCoordinates, getParts, greatCircleDestination, haversineDistance, initialBearing,
  interpolateGreatCircle, intersects, isCCW, isConvex, isSimple,
  isValid, lineInterpolatePoint, lineLocatePoint, meridionalRadius, nearestPoints,
  offsetPolygon, orient, orientation, point, pointInRing,
  pointOnSegment, primeVerticalRadius, reducedLatitude, representativePoint, reverse,
  rhumbBearing, rhumbDestination, rhumbDistance, segmentIntersection, segmentize,
  signedArea, simplify, snap, sphericalPolygonArea, toUPS,
  toUTM, toWebMercator, touches, utmZone, vincentyDestination,
  vincentyDistance, vincentyInverse, within
} from '@pymath/geometry';

export { BinaryHeap, GeographicTilingScheme, geographicBounds, mortonEncode2D, mortonDecode2D, mortonEncode3D, mortonDecode3D } from '@pymath/geometry/spatial';
export { SampledProperty, linearInterpolate, cubicHermiteInterpolate, lagrangeInterpolate } from '@pymath/geometry/temporal';

export { GeoDataFrame, GeoSeries, SpatialIndex, pointsFromXY } from '@pymath/geometry/geodataframe';
