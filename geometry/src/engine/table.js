/** Spatial joins, overlays and dissolves that exchange shared storage columns. */
import { SharedStorage, createSharedColumnView } from '@pymath/storage/storage';
import { groupCodes, aggregateColumn, takeColumn } from '@pymath/storage/columnar';
import { GeometryColumn } from './column.js';
import { PREDICATES, relatePredicate, separatedRelation } from './relate.js';
import { PackedRTree } from './rtree.js';
import { overlayPolygons } from './overlay.js';
import { segmentsMeet } from './predicates.js';

function rowColumn(values, shared) {
  const storage = SharedStorage.fromValues(values.map(v => Math.max(v, 0)), 'int32', { shared });
  const nulls = values.some(v => v < 0) ? Uint8Array.from(values, v => (v < 0 ? 1 : 0)) : null;
  return createSharedColumnView(storage, { nullMask: nulls });
}

/** Row ids with -1 for "no match", ready for takeColumn. */
export function rowIndices(view) {
  return Int32Array.from({ length: view.length }, (_, i) => view.get(i) ?? -1);
}

/**
 * Match features of two geometry columns.
 * Returns { left, right, length } where left/right are int32 column views of row ids
 * ordered by (left, right); unmatched rows of a left/right join have a null partner.
 * `start`/`end` restrict the probed left rows, so workers can each take a slice.
 */
export function spatialJoin(left, right, { predicate = 'intersects', how = 'inner', start = 0, end = left.length, shared = left.shared } = {}) {
  if (!Object.hasOwn(PREDICATES, predicate)) throw new TypeError(`unsupported spatial predicate: ${predicate}`);
  if (!['inner', 'left', 'right'].includes(how)) throw new TypeError('how must be inner, left, or right');
  const sliced = start !== 0 || end !== left.length;
  if (sliced && how === 'right') throw new RangeError('a sliced join cannot determine unmatched right rows');
  const ls = [], rs = [], matched = how === 'right' ? new Uint8Array(right.length) : null;
  const tree = right.index;
  for (let i = start; i < end; i++) {
    const box = left.bounds(i);
    let hits = 0;
    if (box) {
      for (const j of tree.query(box)) {
        if (!relatePredicate(predicate, left, i, right, j)) continue;
        ls.push(i); rs.push(j); hits++;
        if (matched) matched[j] = 1;
      }
    }
    if (!hits && how === 'left') { ls.push(i); rs.push(-1); }
  }
  if (matched) for (let j = 0; j < right.length; j++) if (!matched[j]) { ls.push(-1); rs.push(j); }
  return { left: rowColumn(ls, shared), right: rowColumn(rs, shared), length: ls.length };
}

function polygonsOf(column, i) {
  const type = column.typeAt(i);
  if (type === null) return [];
  if (type !== 'Polygon' && type !== 'MultiPolygon') throw new TypeError(`overlay requires polygonal geometry, got ${type}`);
  return column.parts(i);
}

export function asAreal(polygons) {
  return polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0] }
    : { type: 'MultiPolygon', coordinates: polygons };
}

/** Whether any ring of a polygon list crosses or touches itself away from adjacent edges. */
function selfMeets(polygons) {
  for (const rings of polygons) {
    for (const ring of rings) {
      const closed = ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1];
      const n = closed ? ring.length - 1 : ring.length;
      const boxes = [];
      for (let i = 0; i < n; i++) {
        const p = ring[i], q = ring[(i + 1) % n];
        boxes.push(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]));
      }
      const tree = new PackedRTree(boxes);
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n];
        const found = tree.search(boxes[4 * i], boxes[4 * i + 1], boxes[4 * i + 2], boxes[4 * i + 3], j => {
          if (j <= i + 1 || (i === 0 && j === n - 1)) return false;
          const c = ring[j], d = ring[(j + 1) % n];
          return segmentsMeet(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]);
        });
        if (found) return true;
      }
    }
  }
  return false;
}

/**
 * Dissolve polygon lists into one. A self-intersecting input is resolved on its own
 * first so its winding cannot cancel a neighbour's.
 */
export function unionPolygonSets(sets, options) {
  const all = [];
  for (const set of sets) {
    const clean = selfMeets(set) ? overlayPolygons(set, [], 'union', options) : set;
    for (const polygon of clean) all.push(polygon);
  }
  return overlayPolygons(all, [], 'union', options);
}

/** Union of all (or the selected) polygonal features. */
export function unionAll(column, { indices, gridSize } = {}) {
  const rows = indices ?? Array.from({ length: column.length }, (_, i) => i);
  return asAreal(unionPolygonSets(Array.from(rows, i => polygonsOf(column, i)), { gridSize }));
}

/**
 * Areal overlay of two polygon layers (each assumed free of internal overlaps).
 * how: intersection | difference | identity | union | symmetric_difference.
 * Returns { geometry: GeometryColumn, left, right, area } with source row ids and piece areas.
 */
export function overlayLayers(left, right, { how = 'intersection', gridSize, shared = left.shared } = {}) {
  if (!['intersection', 'difference', 'identity', 'union', 'symmetric_difference'].includes(how)) {
    throw new TypeError(`unsupported overlay mode: ${how}`);
  }
  const geometries = [], ls = [], rs = [];
  const emit = (polygons, l, r) => {
    if (!polygons.length) return;
    geometries.push(asAreal(polygons)); ls.push(l); rs.push(r);
  };
  if (how === 'intersection' || how === 'identity' || how === 'union') {
    for (let i = 0; i < left.length; i++) {
      const a = polygonsOf(left, i);
      if (!a.length) continue;
      for (const j of right.index.query(left.bounds(i))) {
        const b = polygonsOf(right, j);
        if (!b.length) continue;
        // Disjoint and fully contained pairs need no overlay (unless the caller asked for snapping).
        const apart = gridSize === undefined ? separatedRelation(left, i, right, j) : null;
        if (apart && !apart.interiors) continue;
        if (apart && !apart.aOnly) emit(a, i, j);
        else if (apart && !apart.bOnly) emit(b, i, j);
        else emit(overlayPolygons(a, b, 'intersection', { gridSize }), i, j);
      }
    }
  }
  const remainder = (from, against, pair) => {
    for (let i = 0; i < from.length; i++) {
      const a = polygonsOf(from, i);
      if (!a.length) continue;
      const others = against.index.query(from.bounds(i)).flatMap(j => polygonsOf(against, j));
      emit(overlayPolygons(a, others, 'difference', { gridSize }), ...pair(i));
    }
  };
  if (how !== 'intersection') remainder(left, right, i => [i, -1]);
  if (how === 'union' || how === 'symmetric_difference') remainder(right, left, j => [-1, j]);
  const geometry = GeometryColumn.from(geometries, { shared });
  return { geometry, left: rowColumn(ls, shared), right: rowColumn(rs, shared), area: geometry.areas() };
}

/**
 * Group rows by key columns, union each group's polygons and aggregate value columns.
 * aggregations: { name: 'sum' | 'mean' | 'min' | 'max' | 'count' | 'first' }.
 */
export function dissolveLayer(column, keys, { values = {}, aggregations = {}, gridSize, shared = column.shared } = {}) {
  const { codes, firstRows, size } = groupCodes(Object.values(keys));
  if (codes.length !== column.length) throw new RangeError('key columns must match the geometry column length');
  const members = Array.from({ length: size }, () => []);
  codes.forEach((code, row) => members[code].push(row));
  const geometry = GeometryColumn.from(
    members.map(indices => unionAll(column, { indices, gridSize })), { shared });
  const table = {};
  for (const [name, key] of Object.entries(keys)) table[name] = takeColumn(key, firstRows, { shared });
  for (const [name, op] of Object.entries(aggregations)) table[name] = aggregateColumn(values[name], codes, size, op);
  return { geometry, columns: table, length: size };
}
