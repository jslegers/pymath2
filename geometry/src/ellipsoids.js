/** Reference ellipsoids (published defining constants) and geodetic / Earth-centred conversion. */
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
