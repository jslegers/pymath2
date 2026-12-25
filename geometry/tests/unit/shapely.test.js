import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Point, MultiPoint, LineString, LinearRing, MultiLineString, Polygon,
  MultiPolygon, GeometryCollection, asGeometry, bounds, area, length, centroid,
  distance, intersects, contains, within, covers, touches, disjoint, equalsExact,
  isValid, isSimple, convexHull, simplify, lineLocatePoint, lineInterpolatePoint,
  nearestPoints, orient, buffer, boundary, envelope, representativePoint, reverse,
  segmentize, snap, isCCW
} from '../../src/shapely.js';

const square = () => new Polygon([[[0,0],[4,0],[4,4],[0,4],[0,0]]]);

test('Shapely-inspired geometry classes preserve GeoJSON structure', () => {
  assert.deepEqual(new Point([1,2,3]).toJSON(), {type:'Point',coordinates:[1,2,3]});
  assert.equal(new LineString([[0,0],[3,4]]).length,5);
  assert.equal(new LinearRing([[0,0],[1,0],[1,1]]).coordinates.length,4);
  assert.equal(new MultiPoint([[0,0],[1,1]]).type,'MultiPoint');
  assert.equal(new MultiLineString([[[0,0],[1,0]]]).type,'MultiLineString');
  assert.equal(new MultiPolygon([square().coordinates]).type,'MultiPolygon');
  assert.equal(new GeometryCollection([new Point([1,2])]).geometries.length,1);
  assert.equal(asGeometry({type:'Feature',geometry:{type:'Point',coordinates:[2,3]}}).x,2);
});

test('measurements, predicates, holes, and bounds', () => {
  const a=square(), b=new Polygon([[[2,2],[6,2],[6,6],[2,6],[2,2]]]);
  assert.deepEqual(bounds(a),[0,0,4,4]);
  assert.equal(area(a),16);
  assert.equal(length(new LineString([[0,0],[3,4]])),5);
  assert.deepEqual(centroid(a),[2,2]);
  assert.equal(intersects(a,b),true);
  assert.equal(distance(a,b),0);
  assert.equal(contains(a,new Point([2,2])),true);
  assert.equal(within(new Point([2,2]),a),true);
  assert.equal(covers(a,new Point([0,2])),true);
  assert.equal(touches(a,new Point([0,2])),true);
  assert.equal(disjoint(a,new Point([9,9])),true);
  assert.equal(equalsExact(a,square()),true);
  const holed=new Polygon([[[0,0],[6,0],[6,6],[0,6],[0,0]],[[2,2],[4,2],[4,4],[2,4],[2,2]]]);
  assert.equal(area(holed),32);
  assert.equal(contains(holed,new Point([3,3])),false);
  assert.equal(isValid(holed),true);
});

test('hull, simplification, line measures, and nearest points', () => {
  const hull=convexHull(new MultiPoint([[0,0],[2,0],[2,2],[0,2],[1,1]]));
  assert.equal(hull.area,4);
  const line=new LineString([[0,0],[1,0.01],[2,0]]);
  assert.equal(simplify(line,0.1).coordinates.length,2);
  assert.equal(lineLocatePoint(new LineString([[0,0],[10,0]]),[3,2]),3);
  assert.deepEqual(lineInterpolatePoint(new LineString([[0,0],[10,0]]),0.25,{normalized:true}).coordinates,[2.5,0]);
  const pair=nearestPoints(new Point([0,0]),new Point([3,4]));
  assert.deepEqual(pair.map(p=>p.coordinates),[[0,0],[3,4]]);
});

test('orientation, buffer, boundary, envelope, reverse, segmentize and snap', () => {
  const p=square();
  assert.equal(isCCW([[0,0],[4,0],[4,4],[0,4],[0,0]]),true);
  assert.equal(orient(p).coordinates[0][0][0],0);
  assert.ok(buffer(new Point([0,0]),2).area>12);
  assert.equal(boundary(p).type,'MultiLineString');
  assert.deepEqual(envelope(p).coordinates[0][0],[0,0]);
  assert.deepEqual(representativePoint(p).coordinates,[2,2]);
  assert.deepEqual(reverse(new LineString([[0,0],[1,1]])).coordinates,[[1,1],[0,0]]);
  assert.equal(segmentize(new LineString([[0,0],[10,0]]),3).coordinates.length,5);
  assert.deepEqual(snap(new Point([0.01,0]),new Point([0,0]),0.1).coordinates,[0,0]);
  assert.equal(isSimple(new LineString([[0,0],[1,1],[2,0]])),true);
});
