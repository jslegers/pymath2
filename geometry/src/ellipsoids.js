/** Reference ellipsoids (published defining constants) and geodetic / Earth-centred conversion.
 * Also auxiliary latitudes and radii of curvature used by GeographicLib / PROJ. */
const ellipsoid = (name, semiMajor, inverseFlattening) =>
  Object.freeze({ name, semiMajor, flattening: 1 / inverseFlattening, semiMinor: semiMajor * (1 - 1 / inverseFlattening) });

export const ELLIPSOIDS = Object.freeze({
  WGS84: ellipsoid('WGS 84', 6378137, 298.257223563),
  GRS80: ellipsoid('GRS 1980', 6378137, 298.257222101),
  INTERNATIONAL_1924: ellipsoid('International 1924', 6378388, 297),
  BESSEL_1841: ellipsoid('Bessel 1841', 6377397.155, 299.1528128),
  CLARKE_1866: ellipsoid('Clarke 1866', 6378206.4, 294.9786982138982),
  AIRY_1830: ellipsoid('Airy 1830', 6377563.396, 299.3249646),
  KRASSOWSKY_1940: ellipsoid('Krassowsky 1940', 6378245, 298.3),
});

const RAD = Math.PI / 180;

/** [lon, lat] in degrees and height in metres to Earth-centred [x, y, z]. No datum shift is applied. */
export function geodeticToECEF([lon, lat], height = 0, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const e2 = e.flattening * (2 - e.flattening);
  const sin = Math.sin(lat * RAD), cos = Math.cos(lat * RAD);
  const n = e.semiMajor / Math.sqrt(1 - e2 * sin * sin);
  return [(n + height) * cos * Math.cos(lon * RAD), (n + height) * cos * Math.sin(lon * RAD), (n * (1 - e2) + height) * sin];
}

/** Inverse of geodeticToECEF. */
export function ecefToGeodetic([x, y, z], { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const e2 = e.flattening * (2 - e.flattening);
  const p = Math.hypot(x, y);
  if (p < 1e-9) return { lon: 0, lat: z >= 0 ? 90 : -90, height: Math.abs(z) - e.semiMinor };
  let lat = Math.atan2(z, p * (1 - e2)), n = e.semiMajor;
  for (let i = 0; i < 12; i++) {
    const sin = Math.sin(lat);
    n = e.semiMajor / Math.sqrt(1 - e2 * sin * sin);
    lat = Math.atan2(z + e2 * n * sin, p);
  }
  const sin = Math.sin(lat), cos = Math.cos(lat);
  return { lon: Math.atan2(y, x) / RAD, lat: lat / RAD, height: p * cos + z * sin - e.semiMajor * Math.sqrt(1 - e2 * sin * sin) };
}

/** Prime-vertical (transverse) radius of curvature N(φ). */
export function primeVerticalRadius(lat, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const e2 = e.flattening * (2 - e.flattening);
  const sin = Math.sin(lat * RAD);
  return e.semiMajor / Math.sqrt(1 - e2 * sin * sin);
}

/** Meridional radius of curvature M(φ). */
export function meridionalRadius(lat, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const e2 = e.flattening * (2 - e.flattening);
  const sin = Math.sin(lat * RAD);
  const w = Math.sqrt(1 - e2 * sin * sin);
  return e.semiMajor * (1 - e2) / (w * w * w);
}

/** Reduced (parametric) latitude β. */
export function reducedLatitude(lat, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  return Math.atan((1 - e.flattening) * Math.tan(lat * RAD)) / RAD;
}

/** Conformal latitude χ (used by Transverse Mercator / UPS). */
export function conformalLatitude(lat, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const ecc = Math.sqrt(e.flattening * (2 - e.flattening));
  const phi = lat * RAD;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - ecc * Math.atanh(ecc * Math.sin(phi)));
  return Math.atan(t) / RAD;
}

/** Authalic (equal-area) latitude. Series approximation sufficient for |f| ≪ 1. */
export function authalicLatitude(lat, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const e2 = e.flattening * (2 - e.flattening);
  const phi = lat * RAD;
  const q = (1 - e2) * (Math.sin(phi) / (1 - e2 * Math.sin(phi) ** 2) - (1 / (2 * Math.sqrt(e2))) * Math.log((1 - Math.sqrt(e2) * Math.sin(phi)) / (1 + Math.sqrt(e2) * Math.sin(phi))));
  const qp = (1 - e2) * (1 / (1 - e2) - (1 / (2 * Math.sqrt(e2))) * Math.log((1 - Math.sqrt(e2)) / (1 + Math.sqrt(e2))));
  return Math.asin(q / qp) / RAD;
}

/**
 * Convert geodetic (lon, lat, height) to local topocentric ENU metres
 * relative to an origin. Matches GeographicLib LocalCartesian (no datum shift).
 */
export function geodeticToENU([lon, lat], height = 0, origin, { ellipsoid: e = ELLIPSOIDS.WGS84 } = {}) {
  const [ox, oy, oz] = geodeticToECEF(origin.point ?? origin, origin.height ?? 0, { ellipsoid: e });
  const [x, y, z] = geodeticToECEF([lon, lat], height, { ellipsoid: e });
  const olon = (origin.point ? origin.point[0] : origin[0]) * RAD;
  const olat = (origin.point ? origin.point[1] : origin[1]) * RAD;
  const dx = x - ox, dy = y - oy, dz = z - oz;
  const sinLon = Math.sin(olon), cosLon = Math.cos(olon);
  const sinLat = Math.sin(olat), cosLat = Math.cos(olat);
  return [
    -sinLon * dx + cosLon * dy,                                   // East
    -sinLat * cosLon * dx - sinLat * sinLon * dy + cosLat * dz,   // North
     cosLat * cosLon * dx + cosLat * sinLon * dy + sinLat * dz,   // Up
  ];
}

/** Inverse of geodeticToENU. */
export function enuToGeodetic([e, n, u], origin, { ellipsoid: ell = ELLIPSOIDS.WGS84 } = {}) {
  const [ox, oy, oz] = geodeticToECEF(origin.point ?? origin, origin.height ?? 0, { ellipsoid: ell });
  const olon = (origin.point ? origin.point[0] : origin[0]) * RAD;
  const olat = (origin.point ? origin.point[1] : origin[1]) * RAD;
  const sinLon = Math.sin(olon), cosLon = Math.cos(olon);
  const sinLat = Math.sin(olat), cosLat = Math.cos(olat);
  const dx = -sinLon * e - sinLat * cosLon * n + cosLat * cosLon * u;
  const dy =  cosLon * e - sinLat * sinLon * n + cosLat * sinLon * u;
  const dz =               cosLat * n + sinLat * u;
  return ecefToGeodetic([ox + dx, oy + dy, oz + dz], { ellipsoid: ell });
}
