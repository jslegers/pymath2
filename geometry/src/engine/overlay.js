/**
 * Polygon overlay on a snap-rounded planar arrangement.
 *
 * Coordinates are snapped to a binary grid, the linework is noded so that edges
 * meet only at shared nodes, every face receives a winding number per operand,
 * and the boundary of the selected faces is assembled back into polygons.
 * Input rings are oriented shell-CCW / hole-CW; a face is inside an operand when
 * its winding number is non-zero.
 */
import { orient } from './predicates.js';
import { PackedRTree } from './rtree.js';

const OPERATIONS = {
  union: (a, b) => a || b,
  intersection: (a, b) => a && b,
  difference: (a, b) => a && !b,
  symmetricDifference: (a, b) => a !== b,
};

/** Grid spacing keeping every snapped coordinate within 2^44 units. */
export function defaultGridSize(maxAbs) {
  return maxAbs > 0 ? 2 ** (Math.ceil(Math.log2(maxAbs)) - 44) : 1;
}

function shoelace(ring) {
  let sum = 0;
  const [ox, oy] = ring[0];
  for (let i = 1; i + 1 < ring.length; i++) {
    sum += (ring[i][0] - ox) * (ring[i + 1][1] - oy) - (ring[i + 1][0] - ox) * (ring[i][1] - oy);
  }
  return sum / 2;
}

/** Segments [x0, y0, x1, y1, wa, wb] in grid units. `operands` are lists of polygons (lists of rings). */
function toSegments(operands, grid) {
  const out = [];
  operands.forEach((polygons, side) => {
    for (const rings of polygons) {
      rings.forEach((ring, r) => {
        if (ring.length < 3) return;
        const sign = (shoelace(ring) >= 0) === (r === 0) ? 1 : -1;
        for (let i = 0; i < ring.length; i++) {
          const p = ring[i], q = ring[(i + 1) % ring.length];
          const x0 = Math.round(p[0] / grid), y0 = Math.round(p[1] / grid);
          const x1 = Math.round(q[0] / grid), y1 = Math.round(q[1] / grid);
          if (x0 !== x1 || y0 !== y1) out.push([x0, y0, x1, y1, side ? 0 : sign, side ? sign : 0]);
        }
      });
    }
  });
  return out;
}

const boxOf = s => [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])];

function forCandidatePairs(segments, visit) {
  const n = segments.length;
  if (n <= 48) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) visit(segments[i], segments[j]);
    return;
  }
  const tree = new PackedRTree(segments.flatMap(boxOf));
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = boxOf(segments[i]);
    tree.search(a, b, c, d, j => { if (j > i) visit(segments[i], segments[j]); });
  }
}

/** Nearest grid point to the crossing of two properly crossing segments, or null. */
function crossing(s, t) {
  const [ax, ay, bx, by] = s, [cx, cy, dx, dy] = t;
  if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) ||
      Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) return null;
  if ((ax === cx && ay === cy) || (ax === dx && ay === dy) || (bx === cx && by === cy) || (bx === dx && by === dy)) return null;
  if (orient(ax, ay, bx, by, cx, cy) * orient(ax, ay, bx, by, dx, dy) >= 0) return null;
  if (orient(cx, cy, dx, dy, ax, ay) * orient(cx, cy, dx, dy, bx, by) >= 0) return null;
  const A = BigInt(ax), B = BigInt(ay), rx = BigInt(bx) - A, ry = BigInt(by) - B;
  const sx = BigInt(dx) - BigInt(cx), sy = BigInt(dy) - BigInt(cy);
  let den = rx * sy - ry * sx;
  let num = (BigInt(cx) - A) * sy - (BigInt(cy) - B) * sx;
  if (den < 0n) { den = -den; num = -num; }
  const round = v => { // floor(v / den + 1/2)
    const n = 2n * v + den, d = 2n * den, q = n / d;
    return Number(n % d < 0n ? q - 1n : q);
  };
  return [round(A * den + num * rx), round(B * den + num * ry)];
}

/** Whether segment s passes through the closed unit pixel centred on (px, py). */
function touchesPixel(s, px, py) {
  if ((s[0] === px && s[1] === py) || (s[2] === px && s[3] === py)) return true;
  const ax = 2 * s[0], ay = 2 * s[1], bx = 2 * s[2], by = 2 * s[3];
  let left = false, right = false;
  for (const ox of [-1, 1]) {
    for (const oy of [-1, 1]) {
      const o = orient(ax, ay, bx, by, 2 * px + ox, 2 * py + oy);
      if (o >= 0) left = true;
      if (o <= 0) right = true;
    }
  }
  return left && right;
}

/** One round of snap rounding: split every segment at each hot pixel it passes through. */
function snapRound(segments) {
  const hot = new Map();
  const add = (x, y) => hot.set(`${x},${y}`, [x, y]);
  for (const s of segments) { add(s[0], s[1]); add(s[2], s[3]); }
  forCandidatePairs(segments, (s, t) => { const p = crossing(s, t); if (p) add(p[0], p[1]); });
  const points = [...hot.values()];
  const tree = new PackedRTree(points.flatMap(([x, y]) => [x, y, x, y]));
  const out = [];
  for (const s of segments) {
    const [a, b, c, d] = boxOf(s);
    const hits = [];
    tree.search(a, b, c, d, i => { if (touchesPixel(s, points[i][0], points[i][1])) hits.push(points[i]); });
    const dx = Math.sign(s[2] - s[0]), dy = Math.sign(s[3] - s[1]);
    hits.sort(Math.abs(s[2] - s[0]) >= Math.abs(s[3] - s[1])
      ? (p, q) => (p[0] - q[0]) * dx || (p[1] - q[1]) * dy
      : (p, q) => (p[1] - q[1]) * dy || (p[0] - q[0]) * dx);
    for (let i = 1; i < hits.length; i++) {
      out.push([hits[i - 1][0], hits[i - 1][1], hits[i][0], hits[i][1], s[4], s[5]]);
    }
  }
  return out;
}

function node(segments) {
  let current = segments;
  for (let round = 0; round < 8; round++) {
    current = snapRound(current);
    let dirty = false;
    forCandidatePairs(current, (s, t) => { if (!dirty && crossing(s, t)) dirty = true; });
    if (!dirty) return current;
  }
  throw new Error('overlay noding did not converge');
}

/**
 * Build the labelled planar arrangement of two operands.
 * Half-edge h runs from tail[h]; h ^ 1 is its twin; face[h] is the face on its left.
 */
export function arrange(operands, grid) {
  const index = new Map(), xs = [], ys = [];
  const nodeId = (x, y) => {
    const key = `${x},${y}`;
    let id = index.get(key);
    if (id === undefined) { id = xs.length; index.set(key, id); xs.push(x); ys.push(y); }
    return id;
  };
  const edges = new Map();
  for (const s of node(toSegments(operands, grid))) {
    let u = nodeId(s[0], s[1]), v = nodeId(s[2], s[3]), sign = 1;
    if (u > v) { [u, v] = [v, u]; sign = -1; }
    const key = `${u},${v}`;
    let e = edges.get(key);
    if (!e) edges.set(key, e = [u, v, 0, 0]);
    e[2] += sign * s[4];
    e[3] += sign * s[5];
  }
  const tail = [], wa = [], wb = [];
  for (const [u, v, a, b] of edges.values()) {
    if (!a && !b) continue;
    tail.push(u, v); wa.push(a, -a); wb.push(b, -b);
  }
  const out = xs.map(() => []);
  tail.forEach((u, h) => out[u].push(h));
  const upper = h => {
    const u = tail[h], v = tail[h ^ 1];
    return ys[v] > ys[u] || (ys[v] === ys[u] && xs[v] > xs[u]) ? 0 : 1;
  };
  const position = new Int32Array(tail.length);
  for (const list of out) {
    list.sort((h, k) => upper(h) - upper(k) ||
      -orient(xs[tail[h]], ys[tail[h]], xs[tail[h ^ 1]], ys[tail[h ^ 1]], xs[tail[k ^ 1]], ys[tail[k ^ 1]]));
    list.forEach((h, i) => { position[h] = i; });
  }
  // Face cycles.
  const face = new Int32Array(tail.length).fill(-1), faceEdges = [];
  for (let start = 0; start < tail.length; start++) {
    if (face[start] >= 0) continue;
    const id = faceEdges.length, cycle = [];
    let h = start;
    do {
      face[h] = id; cycle.push(h);
      const list = out[tail[h ^ 1]];
      h = list[(position[h ^ 1] + list.length - 1) % list.length];
    } while (h !== start);
    faceEdges.push(cycle);
  }
  // Seed each connected component's unbounded face, then spread winding numbers across edges.
  const parent = xs.map((_, i) => i);
  const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let h = 0; h < tail.length; h += 2) parent[find(tail[h])] = find(tail[h + 1]);
  const lowest = new Map();
  for (let i = 0; i < xs.length; i++) {
    if (!out[i].length) continue;
    const root = find(i), best = lowest.get(root);
    if (best === undefined || xs[i] < xs[best] || (xs[i] === xs[best] && ys[i] < ys[best])) lowest.set(root, i);
  }
  let edgeTree = null;
  if (lowest.size > 1) {
    edgeTree = new PackedRTree(Array.from({ length: tail.length / 2 }, (_, i) => {
      const u = tail[2 * i], v = tail[2 * i + 1];
      return [Math.min(xs[u], xs[v]), Math.min(ys[u], ys[v]), Math.max(xs[u], xs[v]), Math.max(ys[u], ys[v])];
    }).flat());
  }
  const windA = new Array(faceEdges.length), windB = new Array(faceEdges.length);
  for (const [root, i] of lowest) {
    let a = 0, b = 0;
    edgeTree?.search(xs[i], ys[i], Infinity, ys[i], e => {
      const h = 2 * e, u = tail[h], v = tail[h + 1];
      if (find(u) === root) return;
      let dir = 0;
      if (ys[u] <= ys[i] && ys[i] < ys[v]) dir = orient(xs[u], ys[u], xs[v], ys[v], xs[i], ys[i]) > 0 ? 1 : 0;
      else if (ys[v] <= ys[i] && ys[i] < ys[u]) dir = orient(xs[u], ys[u], xs[v], ys[v], xs[i], ys[i]) < 0 ? -1 : 0;
      a += dir * wa[h]; b += dir * wb[h];
    });
    const list = out[i], above = list.filter(h => upper(h) === 0);
    const seed = face[(above.length ? above : list).at(-1)];
    windA[seed] = a; windB[seed] = b;
    const queue = [seed];
    while (queue.length) {
      const f = queue.pop();
      for (const h of faceEdges[f]) {
        const g = face[h ^ 1];
        if (windA[g] !== undefined) continue;
        windA[g] = windA[f] - wa[h]; windB[g] = windB[f] - wb[h];
        queue.push(g);
      }
    }
  }
  return { xs, ys, tail, out, position, face, windA, windB };
}

/** Exact orientation of a simple ring of node ids, taken at its lowest-leftmost vertex. */
function ringDirection(ring, xs, ys) {
  let k = 0;
  for (let i = 1; i < ring.length; i++) {
    if (xs[ring[i]] < xs[ring[k]] || (xs[ring[i]] === xs[ring[k]] && ys[ring[i]] < ys[ring[k]])) k = i;
  }
  const p = ring[(k + ring.length - 1) % ring.length], q = ring[k], r = ring[(k + 1) % ring.length];
  return orient(xs[p], ys[p], xs[q], ys[q], xs[r], ys[r]);
}

/** Drop vertices lying exactly on the straight line between their neighbours. */
function dropCollinear(ring, xs, ys) {
  const straight = (a, b, c) => orient(xs[a], ys[a], xs[b], ys[b], xs[c], ys[c]) === 0;
  const out = [];
  for (const p of ring) {
    while (out.length > 1 && straight(out.at(-2), out.at(-1), p)) out.pop();
    out.push(p);
  }
  while (out.length > 3 && straight(out.at(-2), out.at(-1), out[0])) out.pop();
  while (out.length > 3 && straight(out.at(-1), out[0], out[1])) out.shift();
  return out;
}

/** Twice-grid-unit test of whether (px, py) is inside a ring; the point must not lie on it. */
function insideRing(px, py, ring, xs, ys) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = 2 * xs[ring[j]], ay = 2 * ys[ring[j]], bx = 2 * xs[ring[i]], by = 2 * ys[ring[i]];
    if ((ay > py) !== (by > py) && orient(ax, ay, bx, by, px, py) === (by > ay ? 1 : -1)) inside = !inside;
  }
  return inside;
}

function assemble({ xs, ys, tail, out, position, face, windA, windB }, keep, grid) {
  const inside = f => keep(windA[f] !== 0, windB[f] !== 0);
  const selected = tail.map((_, h) => inside(face[h]) && !inside(face[h ^ 1]));
  const used = new Uint8Array(tail.length);
  const shells = [], holes = [];
  const emit = loop => {
    const direction = ringDirection(loop, xs, ys);
    if (direction) (direction > 0 ? shells : holes).push(dropCollinear(loop, xs, ys));
  };
  for (let start = 0; start < tail.length; start++) {
    if (!selected[start] || used[start]) continue;
    // Walk one boundary, cutting it into simple loops wherever it revisits a node.
    const path = [], seen = new Map();
    let h = start;
    do {
      used[h] = 1;
      const u = tail[h];
      if (seen.has(u)) {
        const loop = path.splice(seen.get(u));
        for (const v of loop) seen.delete(v);
        emit(loop);
      }
      seen.set(u, path.length); path.push(u);
      const list = out[tail[h ^ 1]];
      let i = position[h ^ 1];
      do { i = (i + list.length - 1) % list.length; } while (!selected[list[i]]);
      h = list[i];
    } while (h !== start);
    emit(path);
  }
  const boxes = shells.flatMap(ring => {
    const x = ring.map(i => xs[i]), y = ring.map(i => ys[i]);
    return [x.reduce((a, b) => Math.min(a, b)), y.reduce((a, b) => Math.min(a, b)),
      x.reduce((a, b) => Math.max(a, b)), y.reduce((a, b) => Math.max(a, b))];
  });
  const areas = shells.map(ring => Math.abs(shoelace(ring.map(i => [xs[i], ys[i]]))));
  const tree = new PackedRTree(boxes);
  const polygons = shells.map(ring => [ring]);
  for (const hole of holes) {
    // Midpoint of a hole edge: it cannot lie on a shell, which shares no edge with the hole.
    const mx = xs[hole[0]] + xs[hole[1]], my = ys[hole[0]] + ys[hole[1]];
    let best = -1;
    tree.search(mx / 2, my / 2, mx / 2, my / 2, s => {
      if ((best < 0 || areas[s] < areas[best]) && insideRing(mx, my, shells[s], xs, ys)) best = s;
    });
    if (best < 0) throw new Error('overlay produced a hole without a shell');
    polygons[best].push(hole);
  }
  return polygons.map(rings => rings.map(ring => [...ring, ring[0]].map(i => [xs[i] * grid, ys[i] * grid])));
}

function largest(operands) {
  let max = 0;
  for (const polygons of operands) for (const rings of polygons) for (const ring of rings) for (const p of ring) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) throw new TypeError('coordinates must be finite');
    max = Math.max(max, Math.abs(p[0]), Math.abs(p[1]));
  }
  return max;
}

export function resolveGrid(operands, gridSize) {
  const max = largest(operands);
  if (gridSize === undefined) return defaultGridSize(max);
  if (!(gridSize > 0) || max / gridSize > 2 ** 44) throw new RangeError('gridSize must be positive and at least maxAbsCoordinate / 2^44');
  return gridSize;
}

/**
 * Overlay two polygon lists. Each list is [polygon, ...], polygon = [shell, ...holes].
 * Returns a polygon list; lower-dimensional results (shared edges, points) are omitted.
 */
export function overlayPolygons(a, b, operation, { gridSize } = {}) {
  const keep = OPERATIONS[operation];
  if (!keep) throw new TypeError(`unsupported overlay operation: ${operation}`);
  const grid = resolveGrid([a, b], gridSize);
  return assemble(arrange([a, b], grid), keep, grid);
}
