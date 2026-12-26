import test from 'node:test';
import assert from 'node:assert/strict';
import { Polygon as ClipPolygon, isConvex, signedArea } from '../../src/polygon.js';
import {
  Point, LineString, LinearRing, Polygon, MultiPoint, MultiLineString,
  MultiPolygon, GeometryCollection, asGeometry, getCoordinates, getParts,
  bounds, area, length, centroid, contains, covers, intersects, distance,
  equalsExact, isValid, isSimple, convexHull, simplify, lineLocatePoint,
  lineInterpolatePoint, nearestPoints, orient, buffer, boundary, envelope,
  representativePoint, reverse, segmentize, snap, isCCW,
} from '../../src/shapely.js';

const square = (x=0,y=0,s=2) => new Polygon([[[x,y],[x+s,y],[x+s,y+s],[x,y+s],[x,y]]]);

test('polygon clipping handles degenerate, disjoint, contained, and unsupported cases', () => {
  const a = new ClipPolygon([[0,0],[4,0],[4,4],[0,4]]);
  const disjoint = new ClipPolygon([[8,8],[9,8],[9,9],[8,9]]);
  const inner = new ClipPolygon([[1,1],[2,1],[2,2],[1,2]]);
  assert.equal(signedArea([[0,0],[1,0],[1,1],[0,1]]), 1);
  assert.equal(isConvex([[0,0],[1,0],[1,1],[0,1]]), true);
  assert.equal(isConvex([[0,0],[1,0]]), false);
  assert.equal(isConvex([[0,0],[1,0],[2,0]]), false);
  assert.equal(a.intersection(disjoint), null);
  assert.deepEqual(a.union(disjoint), [a, disjoint]);
  assert.equal(a.union(inner), a);
  assert.deepEqual(new ClipPolygon([[1,1],[2,1],[2,2],[1,2]]).difference(a), []);
  const partial = new ClipPolygon([[3,-1],[5,-1],[5,1],[3,1]]);
  assert.throws(() => a.union(partial), /overlapping polygons/);
  assert.throws(() => a.difference(partial), /difference/);
  assert.throws(() => a.intersection(disjoint).intersection(a), TypeError);
  assert.throws(() => new ClipPolygon([[0,0],[1,1],[2,2]]), /non-zero/);
  assert.throws(() => new ClipPolygon([[0,0],[1,0]]), /three vertices/);
});

test('GeoJSON conversion, empty collections, coordinate extraction, and validation', () => {
  const collection = asGeometry({type:'FeatureCollection',features:[
    {type:'Feature',geometry:{type:'Point',coordinates:[1,2]}},
    {type:'Feature',geometry:{type:'LineString',coordinates:[[0,0],[1,1]]}},
  ]});
  assert.equal(collection.type, 'GeometryCollection');
  assert.equal(getCoordinates(collection).length, 3);
  assert.equal(getParts(collection).length, 2);
  assert.equal(asGeometry({type:'GeometryCollection',geometries:[]}).isEmpty, true);
  assert.equal(bounds(new GeometryCollection([])), null);
  assert.equal(centroid(new GeometryCollection([])), null);
  assert.equal(area(new MultiPolygon([])), 0);
  assert.equal(length(new MultiLineString([])), 0);
  assert.throws(() => asGeometry(null), /GeoJSON geometry/);
  assert.throws(() => asGeometry({type:'CircularString',coordinates:[]}), /Unsupported geometry/);
  assert.throws(() => new Point([NaN, 0]), /finite/);
  assert.throws(() => new LinearRing([[0,0],[1,1]]), /three distinct/);
  assert.equal(isValid({type:'Polygon',coordinates:[]}), false);
  assert.equal(isValid({type:'Point',coordinates:[Infinity,0]}), false);
});

test('centroids, predicates, distances, and equality cover non-polygon geometry families', () => {
  const line = new LineString([[0,0],[2,0],[2,2]]);
  const multiLine = new MultiLineString([[[0,0],[2,0]],[[4,0],[6,0]]]);
  const multiPoly = new MultiPolygon([square().coordinates, square(4,0).coordinates]);
  assert.deepEqual(centroid(new Point([3,4])), [3,4]);
  assert.deepEqual(centroid(line), [1.5,0.5]);
  assert.deepEqual(centroid(multiLine), [3,0]);
  assert.deepEqual(centroid(multiPoly), [3,1]);
  assert.equal(contains(new Point([0,0]), new Point([0,0])), true);
  assert.equal(contains(new MultiPoint([[0,0],[1,1]]), new MultiPoint([[1,1]])), true);
  assert.equal(covers(square(), new Point([0,1])), true);
  assert.equal(intersects(new LineString([[0,0],[2,2]]), new LineString([[0,2],[2,0]])), true);
  assert.equal(distance(new Point([0,0]), new Point([3,4])), 5);
  assert.equal(equalsExact(new Point([0,0]), new Point([0.001,0]), 0.01), true);
  assert.equal(isSimple(new LineString([[0,0],[2,2],[0,2],[2,0]])), false);
  assert.equal(isValid(new Polygon([[[0,0],[1,0],[2,0],[0,0]]])), false);
});

test('simplification, line interpolation, nearest points, and buffer validation', () => {
  const line = new LineString([[0,0],[1,0],[2,0]]);
  assert.equal(simplify(line, 0).coordinates.length, 2);
  assert.equal(lineLocatePoint(line, [1,1], {normalized:true}), 0.5);
  assert.deepEqual(lineInterpolatePoint(line, 20).coordinates, [2,0]);
  assert.deepEqual(lineInterpolatePoint(line, -2).coordinates, [0,0]);
  assert.equal(nearestPoints(new Point([0,0]), new Point([0,0]))[0].x, 0);
  assert.throws(() => lineLocatePoint(new Point([0,0]), [0,0]), /LineString/);
  assert.throws(() => buffer(new Point([0,0]), 1, {segments:3}), /segments/);
  assert.equal(buffer(new Point([0,0]), -1).isEmpty, true);
  assert.throws(() => buffer(line, 1), /supports Point and Polygon/);
  assert.throws(() => buffer(new Polygon([[[0,0],[2,0],[2,2],[0,2],[0,0]],[[0.5,0.5],[1,0.5],[1,1],[0.5,1],[0.5,0.5]]]), 1), /convex polygon/);
  assert.throws(() => segmentize(line, 0), /maxLength/);
  assert.throws(() => snap(line, line, -1), /tolerance/);
});

test('boundary, envelope, representative point, reverse, segmentize, snap, and orientation edge cases', () => {
  assert.equal(boundary(new Point([1,2])).isEmpty, true);
  assert.equal(envelope(new GeometryCollection([])).isEmpty, true);
  assert.deepEqual(envelope(new Point([1,2])).coordinates, [1,2]);
  assert.equal(representativePoint(new Point([1,2])).x, 1);
  assert.equal(reverse(new Point([1,2])).x, 1);
  assert.equal(reverse(new MultiPoint([[0,0],[1,1]])).coordinates.length, 2);
  assert.equal(segmentize(new GeometryCollection([new LineString([[0,0],[2,0]])]), 1).geometries[0].coordinates.length, 3);
  assert.deepEqual(snap(new Point([0.5,0.1]), new LineString([[0,0],[1,0]]), 0.2).coordinates, [0.5,0]);
  assert.throws(() => isCCW({coordinates: 3}), /coordinate ring/);
  assert.equal(orient(new Polygon([[[0,0],[0,1],[1,1],[1,0],[0,0]]])).coordinates[0][0][1], 0);
});
