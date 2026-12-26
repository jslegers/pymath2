/** Exact planar orientation and segment tests on IEEE doubles. */

const view = new DataView(new ArrayBuffer(8));

/** A finite double as an integer multiple of 2^-1074. */
function exact(value) {
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const exponent = (bits >> 52n) & 0x7ffn;
  let mantissa = bits & 0xfffffffffffffn;
  if (exponent) mantissa = (mantissa | 0x10000000000000n) << (exponent - 1n);
  return bits >> 63n ? -mantissa : mantissa;
}

/** Sign of the cross product (b - a) x (c - a): 1 left turn, -1 right turn, 0 collinear. */
export function orient(ax, ay, bx, by, cx, cy) {
  const dx1 = bx - ax, dy1 = by - ay, dx2 = cx - ax, dy2 = cy - ay;
  const l = dx1 * dy2, r = dy1 * dx2, det = l - r;
  if (Math.abs(det) > 4e-16 * (Math.abs(l) + Math.abs(r))) return det > 0 ? 1 : -1;
  // A repeated point is collinear by definition; this is common for linework sharing vertices.
  if ((cx === ax && cy === ay) || (cx === bx && cy === by) || (ax === bx && ay === by)) return 0;
  // Small integers: every difference and product above was computed without rounding.
  if (Number.isInteger(ax) && Number.isInteger(ay) && Number.isInteger(bx) && Number.isInteger(by) &&
      Number.isInteger(cx) && Number.isInteger(cy) && Number.isSafeInteger(dx1) && Number.isSafeInteger(dy1) &&
      Number.isSafeInteger(dx2) && Number.isSafeInteger(dy2) && Number.isSafeInteger(l) && Number.isSafeInteger(r)) {
    return Math.sign(det);
  }
  const x = exact(ax), y = exact(ay);
  const d = (exact(bx) - x) * (exact(cy) - y) - (exact(by) - y) * (exact(cx) - x);
  return d > 0n ? 1 : d < 0n ? -1 : 0;
}

/** Whether p, already known to be collinear with a-b, lies within the segment. */
export function within1d(px, py, ax, ay, bx, by) {
  return px >= Math.min(ax, bx) && px <= Math.max(ax, bx) && py >= Math.min(ay, by) && py <= Math.max(ay, by);
}

/** Whether closed segments a-b and c-d share at least one point. */
export function segmentsMeet(ax, ay, bx, by, cx, cy, dx, dy) {
  if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) ||
      Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) return false;
  const o1 = orient(ax, ay, bx, by, cx, cy), o2 = orient(ax, ay, bx, by, dx, dy);
  if (o1 * o2 > 0) return false;
  const o3 = orient(cx, cy, dx, dy, ax, ay), o4 = orient(cx, cy, dx, dy, bx, by);
  return o3 * o4 <= 0;
}
