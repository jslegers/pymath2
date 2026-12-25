/** Destination points, rhumb lines, cross-track distance and area on the sphere. Points are [lon, lat] degrees. */
import { haversineDistance, initialBearing } from './geodesic.js';

const RAD = Math.PI / 180, R = 6371008.8;
const wrap = angle => angle - 2 * Math.PI * Math.floor((angle + Math.PI) / (2 * Math.PI));
const degLon = lambda => wrap(lambda) / RAD;

/** Point reached by following a great circle from `start`. */
export function greatCircleDestination([lon, lat], bearing, distance, { radius = R } = {}) {
  const d = distance / radius, b = bearing * RAD, p1 = lat * RAD;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const dl = Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [degLon(lon * RAD + dl), p2 / RAD];
}

const stretched = p => Math.log(Math.tan(Math.PI / 4 + p / 2));

function rhumb(a, b) {
  const p1 = a[1] * RAD, p2 = b[1] * RAD, dp = p2 - p1;
  const dl = wrap((b[0] - a[0]) * RAD);
  const ds = stretched(p2) - stretched(p1);
  const q = Math.abs(ds) > 1e-12 ? dp / ds : Math.cos(p1);
  return { dp, dl, ds, q };
}
/** Length of the constant-bearing line between two points (the shorter way round). */
export function rhumbDistance(a, b, { radius = R } = {}) {
  const { dp, dl, q } = rhumb(a, b);
  return Math.hypot(dp, q * dl) * radius;
}
export function rhumbBearing(a, b) {
  const { dl, ds } = rhumb(a, b);
  return (Math.atan2(dl, ds) / RAD + 360) % 360;
}
export function rhumbDestination([lon, lat], bearing, distance, { radius = R } = {}) {
  const d = distance / radius, b = bearing * RAD, p1 = lat * RAD;
  const p2 = p1 + d * Math.cos(b);
  if (Math.abs(p2) > Math.PI / 2) throw new RangeError('rhumb line passes a pole');
  const ds = stretched(p2) - stretched(p1);
  const q = Math.abs(ds) > 1e-12 ? (p2 - p1) / ds : Math.cos(p1);
  return [degLon(lon * RAD + d * Math.sin(b) / q), p2 / RAD];
}

/** Signed distance from `point` to the great circle through start and end; positive is right of travel. */
export function crossTrackDistance(point, start, end, { radius = R } = {}) {
  const d13 = haversineDistance(start, point, { radius }) / radius;
  const turn = (initialBearing(start, point) - initialBearing(start, end)) * RAD;
  return Math.asin(Math.sin(d13) * Math.sin(turn)) * radius;
}

/** Area in m² enclosed by great-circle edges (the smaller of the two regions). */
export function sphericalPolygonArea(ring, { radius = R } = {}) {
  if (!Array.isArray(ring) || ring.length < 3) throw new TypeError('ring needs at least 3 points');
  let excess = 0, turn = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const dl = wrap((b[0] - a[0]) * RAD);
    const t1 = Math.tan(a[1] * RAD / 2), t2 = Math.tan(b[1] * RAD / 2);
    excess += 2 * Math.atan2(Math.tan(dl / 2) * (t1 + t2), 1 + t1 * t2);
    turn += dl;
  });
  // A ring that winds once around the globe encloses a pole.
  let solid = Math.abs(turn) > Math.PI ? 2 * Math.PI - Math.abs(excess) : Math.abs(excess);
  solid = Math.abs(solid);
  return Math.min(solid, 4 * Math.PI - solid) * radius * radius;
}
