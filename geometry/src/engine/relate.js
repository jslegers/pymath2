/** Spatial predicates evaluated directly on GeometryColumn buffers. */
import { orient, segmentsMeet, within1d } from './predicates.js';
import { PackedRTree } from './rtree.js';
import { arrange, resolveGrid } from './overlay.js';

const INDEX_THRESHOLD = 64;
const cache = new WeakMap();
const isArea = t => t === 'Polygon' || t === 'MultiPolygon';
const isPuntal = t => t === 'Point' || t === 'MultiPoint';

/** Edges of feature i (as pairs of coordinate positions), indexed when there are many. */
function prepare(column, i) {
  let features = cache.get(column);
  if (!features) cache.set(column, features = new Map());
  let prepared = features.get(i);
  if (prepared) return prepared;
  const from = [], to = [], firsts = [];
  const closed = isArea(column.typeAt(i));
  column.forEachRing(i, (start, end) => {
    if (start === end) return;
    firsts.push(start);
    for (let k = start; k + 1 < end; k++) { from.push(k); to.push(k + 1); }
    if (closed) { from.push(end - 1); to.push(start); }
  });
  prepared = { from, to, firsts, tree: null };
  if (from.length > INDEX_THRESHOLD) {
    const x = column.x.data, y = column.y.data;
    prepared.tree = new PackedRTree(from.flatMap((a, e) => [
      Math.min(x[a], x[to[e]]), Math.min(y[a], y[to[e]]), Math.max(x[a], x[to[e]]), Math.max(y[a], y[to[e]])]));
    features.set(i, prepared); // only large features are worth keeping
  }
  return prepared;
}

function someEdge(prepared, x0, y0, x1, y1, test) {
  if (prepared.tree) return prepared.tree.search(x0, y0, x1, y1, e => test(prepared.from[e], prepared.to[e]));
  for (let e = 0; e < prepared.from.length; e++) if (test(prepared.from[e], prepared.to[e]) === true) return true;
  return false;
}

/** 1 interior, 0 boundary, -1 exterior of polygonal feature i. */
export function locatePoint(column, i, px, py) {
  const box = column.bounds(i);
  if (!box || px < box[0] || py < box[1] || px > box[2] || py > box[3]) return -1;
  const x = column.x.data, y = column.y.data;
  let inside = false;
  const onBoundary = someEdge(prepare(column, i), px, py, box[2], py, (a, b) => {
    const ax = x[a], ay = y[a], bx = x[b], by = y[b];
    if ((ay > py && by > py) || (ay < py && by < py) || (ax < px && bx < px)) return false;
    const o = orient(ax, ay, bx, by, px, py);
    if (o === 0 && within1d(px, py, ax, ay, bx, by)) return true;
    if ((ay > py) !== (by > py) && o === (by > ay ? 1 : -1)) inside = !inside;
    return false;
  });
  return onBoundary ? 0 : inside ? 1 : -1;
}

/** 0 boundaries apart, 1 they meet, 2 two edges properly cross (only looked for when asked). */
function boundaryContact(a, i, b, j, findCrossing) {
  let pa = prepare(a, i), pb = prepare(b, j);
  if (pa.from.length > pb.from.length) { [a, i, b, j, pa, pb] = [b, j, a, i, pb, pa]; }
  const ax = a.x.data, ay = a.y.data, bx = b.x.data, by = b.y.data;
  let contact = 0;
  for (let e = 0; e < pa.from.length; e++) {
    const p = pa.from[e], q = pa.to[e];
    const done = someEdge(pb, Math.min(ax[p], ax[q]), Math.min(ay[p], ay[q]), Math.max(ax[p], ax[q]), Math.max(ay[p], ay[q]),
      (r, s) => {
        if (!segmentsMeet(ax[p], ay[p], ax[q], ay[q], bx[r], by[r], bx[s], by[s])) return false;
        contact = 1;
        if (!findCrossing) return true;
        if (orient(ax[p], ay[p], ax[q], ay[q], bx[r], by[r]) * orient(ax[p], ay[p], ax[q], ay[q], bx[s], by[s]) < 0 &&
            orient(bx[r], by[r], bx[s], by[s], ax[p], ay[p]) * orient(bx[r], by[r], bx[s], by[s], ax[q], ay[q]) < 0) contact = 2;
        return contact === 2;
      });
    if (done) break;
  }
  return contact;
}

/** How two polygonal features relate when their boundaries do not meet. */
function separated(a, i, b, j) {
  // No ring touches the other boundary, so one vertex decides each whole ring.
  const side = (src, s, dst, d) => prepare(src, s).firsts.map(k => locatePoint(dst, d, src.x.data[k], src.y.data[k]) > 0);
  const ab = side(a, i, b, j), ba = side(b, j, a, i);
  const aIn = ab.every(Boolean) && !ba.some(Boolean), bIn = ba.every(Boolean) && !ab.some(Boolean);
  return { contact: false, interiors: ab.includes(true) || ba.includes(true), aOnly: !aIn, bOnly: !bIn };
}

/** Like separated(), or null when the boundaries meet and only a full overlay can tell. */
export function separatedRelation(a, i, b, j) {
  return boundaryContact(a, i, b, j, false) ? null : separated(a, i, b, j);
}

/** { contact, interiors, aOnly, bOnly } for two polygonal features. */
function relateAreas(a, i, b, j) {
  const contact = boundaryContact(a, i, b, j, true);
  if (!contact) return separated(a, i, b, j);
  if (contact === 2) return { contact: true, interiors: true, aOnly: true, bOnly: true };
  const operands = [a.parts(i), b.parts(j)];
  const { face, windA, windB } = arrange(operands, resolveGrid(operands));
  const result = { contact: true, interiors: false, aOnly: false, bOnly: false };
  for (const f of face) {
    const inA = windA[f] !== 0, inB = windB[f] !== 0;
    if (inA && inB) result.interiors = true;
    else if (inA) result.aOnly = true;
    else if (inB) result.bOnly = true;
  }
  return result;
}

function pointsOf(column, i) {
  const out = [];
  column.forEachRing(i, start => out.push(start));
  return out;
}

function onLines(column, i, px, py) {
  const x = column.x.data, y = column.y.data;
  return someEdge(prepare(column, i), px, py, px, py, (a, b) =>
    orient(x[a], y[a], x[b], y[b], px, py) === 0 && within1d(px, py, x[a], y[a], x[b], y[b]));
}

/** Location of every point of puntal feature i relative to feature j of any supported type. */
function locations(a, i, b, j) {
  const type = b.typeAt(j);
  return pointsOf(a, i).map(k => {
    const px = a.x.data[k], py = a.y.data[k];
    if (isArea(type)) return locatePoint(b, j, px, py);
    if (isPuntal(type)) return pointsOf(b, j).some(m => b.x.data[m] === px && b.y.data[m] === py) ? 1 : -1;
    if (!onLines(b, j, px, py)) return -1;
    const ends = [];
    b.forEachRing(j, (s, e) => ends.push(s, e - 1));
    return ends.filter(m => b.x.data[m] === px && b.y.data[m] === py).length % 2 ? 0 : 1;
  });
}

function intersects(a, i, b, j) {
  const ta = a.typeAt(i), tb = b.typeAt(j);
  if (isPuntal(ta)) return locations(a, i, b, j).some(v => v >= 0);
  if (isPuntal(tb)) return locations(b, j, a, i).some(v => v >= 0);
  if (boundaryContact(a, i, b, j, false)) return true;
  const inArea = (src, s, dst, d) => isArea(dst.typeAt(d)) &&
    prepare(src, s).firsts.some(k => locatePoint(dst, d, src.x.data[k], src.y.data[k]) >= 0);
  return inArea(a, i, b, j) || inArea(b, j, a, i);
}

function unsupported(name, a, i, b, j) {
  throw new TypeError(`predicate '${name}' is not supported for ${a.typeAt(i)} and ${b.typeAt(j)}`);
}

/** Whether feature i of a is covered by (strict: within) feature j of b. */
function inside(a, i, b, j, strict) {
  const ta = a.typeAt(i), tb = b.typeAt(j);
  if (isPuntal(ta)) {
    const where = locations(a, i, b, j);
    return where.every(v => v >= 0) && (!strict || where.some(v => v > 0));
  }
  if (isPuntal(tb) && isArea(ta)) return false;
  if (!isArea(ta) || !isArea(tb)) unsupported(strict ? 'within' : 'coveredBy', a, i, b, j);
  const r = relateAreas(a, i, b, j);
  return r.interiors && !r.aOnly;
}

function touches(a, i, b, j) {
  const ta = a.typeAt(i), tb = b.typeAt(j);
  if (isPuntal(ta) || isPuntal(tb)) {
    if (isPuntal(ta) && isPuntal(tb)) return false;
    const where = isPuntal(ta) ? locations(a, i, b, j) : locations(b, j, a, i);
    return where.includes(0) && !where.includes(1);
  }
  if (!isArea(ta) || !isArea(tb)) unsupported('touches', a, i, b, j);
  const r = relateAreas(a, i, b, j);
  return r.contact && !r.interiors;
}

function overlaps(a, i, b, j) {
  const ta = a.typeAt(i), tb = b.typeAt(j);
  if (isArea(ta) && isArea(tb)) {
    const r = relateAreas(a, i, b, j);
    return r.interiors && r.aOnly && r.bOnly;
  }
  if (isPuntal(ta) && isPuntal(tb)) {
    const ab = locations(a, i, b, j), ba = locations(b, j, a, i);
    return ab.includes(1) && ab.includes(-1) && ba.includes(-1);
  }
  if (isArea(ta) !== isArea(tb)) return false; // different dimensions never overlap
  return unsupported('overlaps', a, i, b, j);
}

export const PREDICATES = Object.freeze({
  intersects,
  within: (a, i, b, j) => inside(a, i, b, j, true),
  contains: (a, i, b, j) => inside(b, j, a, i, true),
  coveredBy: (a, i, b, j) => inside(a, i, b, j, false),
  covers: (a, i, b, j) => inside(b, j, a, i, false),
  touches,
  overlaps,
});

/** Evaluate a named predicate between feature i of column a and feature j of column b. */
export function relatePredicate(name, a, i, b, j) {
  if (!Object.hasOwn(PREDICATES, name)) throw new TypeError(`unsupported spatial predicate: ${name}`);
  if (a.bounds(i) === null || b.bounds(j) === null) return false;
  return PREDICATES[name](a, i, b, j);
}
