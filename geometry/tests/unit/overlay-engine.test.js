import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { takeColumn } from '@pymath/storage/columnar';
import {
  GeometryColumn, spatialJoin, overlayLayers, dissolveLayer, unionAll, rowIndices, relatePredicate,
  union, intersection, difference, symmetricDifference, makeValid, contains, geometryArea, GeoDataFrame,
} from '../../src/index.js';

const box = (x0, y0, x1, y1) => ({ type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const A = box(0, 0, 4, 4), B = box(2, 2, 6, 6);

test('set operations on overlapping polygons', () => {
  near(geometryArea(union(A, B)), 28);
  near(geometryArea(intersection(A, B)), 4);
  near(geometryArea(difference(A, B)), 12);
  near(geometryArea(symmetricDifference(A, B)), 24);
});

test('shared edges merge, corner contact stays two parts, holes survive', () => {
  assert.equal(union(box(0, 0, 1, 1), box(1, 0, 2, 1)).type, 'Polygon');
  assert.equal(union(box(0, 0, 1, 1), box(1, 1, 2, 2)).type, 'MultiPolygon');
  const donut = difference(box(0, 0, 10, 10), box(3, 3, 7, 7));
  assert.equal(donut.coordinates.length, 2);
  near(geometryArea(donut), 84);
});

test('self-intersecting input is repaired', () => {
  const bowtie = { type: 'Polygon', coordinates: [[[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]]] };
  near(geometryArea(makeValid(bowtie)), 2);
  near(geometryArea(unionAll(GeometryColumn.from([bowtie, box(0, 0, 2, 2)]))), 4);
});

test('predicates see the whole shape, not only its vertices', () => {
  const u = { type: 'Polygon', coordinates: [[[0, 0], [6, 0], [6, 6], [4, 6], [4, 2], [2, 2], [2, 6], [0, 6], [0, 0]]] };
  assert.equal(contains(u, box(1, 3, 5, 4)), false);
  assert.equal(contains(u, box(0.5, 0.5, 5.5, 1.5)), true);
  const col = GeometryColumn.from([A, box(4, 0, 6, 4)]);
  assert.equal(relatePredicate('touches', col, 0, col, 1), true);
  assert.equal(relatePredicate('overlaps', col, 0, col, 1), false);
});

test('join, take and dissolve over shared storage columns', () => {
  const points = GeometryColumn.from([[1, 1], [5, 5], [9, 9], [3, 3]].map(c => ({ type: 'Point', coordinates: c })), { shared: true });
  const zones = GeometryColumn.from([A, B], { shared: true });
  const pairs = spatialJoin(points, zones, { predicate: 'within', how: 'left' });
  assert.deepEqual(pairs.left.toArray(), [0, 1, 2, 3, 3]);
  assert.deepEqual(pairs.right.toArray(), [0, 1, null, 0, 1]);
  assert.equal(pairs.left.storage.shared, true);
  assert.deepEqual(takeColumn(['a', 'b'], rowIndices(pairs.right)), ['a', 'b', null, 'a', 'b']);
  const result = dissolveLayer(GeometryColumn.from([A, B, box(10, 10, 11, 11)]), { group: ['x', 'x', 'y'] },
    { values: { pop: Float64Array.of(1, 2, 3) }, aggregations: { pop: 'sum' } });
  near(result.geometry.areas().data[0], 28);
  assert.deepEqual([...result.columns.pop], [3, 3]);
});

test('layer overlay partitions the area', () => {
  const left = GeometryColumn.from([A]), right = GeometryColumn.from([B, box(1, 1, 2, 2)]);
  const out = overlayLayers(left, right, { how: 'union' });
  near(out.area.data.reduce((s, v) => s + v, 0), 28);
  assert.equal(out.left.length, out.geometry.length);
});

test('a worker joins a slice of the same shared buffers', async () => {
  const points = GeometryColumn.from(Array.from({ length: 100 }, (_, i) => ({ type: 'Point', coordinates: [i % 10, i / 10] })), { shared: true });
  const zones = GeometryColumn.from([A, B], { shared: true });
  const engine = new URL('../../src/engine/index.js', import.meta.url).href;
  const worker = new Worker(`
    const { parentPort, workerData } = require('node:worker_threads');
    import(workerData.engine).then(({ GeometryColumn, spatialJoin }) => {
      const out = spatialJoin(GeometryColumn.fromTransfer(workerData.points), GeometryColumn.fromTransfer(workerData.zones),
        { start: 50, end: 100 });
      parentPort.postMessage(out.left.toArray());
    });`, { eval: true, workerData: { engine, points: points.toTransfer(), zones: zones.toTransfer() } });
  const got = await new Promise((resolve, reject) => { worker.once('message', resolve); worker.once('error', reject); });
  assert.deepEqual(got, spatialJoin(points, zones).left.toArray().filter(i => i >= 50));
});

test('GeoDataFrame overlay, clip, dissolve and empty results', () => {
  const left = new GeoDataFrame([{ a: 1, geometry: A }]), right = new GeoDataFrame([{ b: 2, geometry: B }]);
  const pieces = left.overlay(right);
  assert.equal(pieces.length, 1);
  assert.equal(pieces.toRecords()[0].b, 2);
  near(left.clip([0, 0, 2, 2]).area[0], 4);
  assert.equal(left.clip([20, 20, 21, 21]).length, 0);
  const both = new GeoDataFrame([{ k: 1, geometry: A }, { k: 1, geometry: B }]).dissolve('k');
  near(both.area[0], 28);
});
