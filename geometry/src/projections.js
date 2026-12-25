/** Universal Transverse Mercator (Krüger series), spherical Web Mercator and
 * Universal Polar Stereographic (UPS). Pure numeric – CPU & GPU friendly. */
import { ELLIPSOIDS } from './ellipsoids.js';

const RAD = Math.PI / 180, K0 = 0.9996, FALSE_EASTING = 500000, FALSE_NORTHING = 10000000;

/** UTM zone number, including the Norway and Svalbard exceptions. */
export function utmZone([lon, lat]) {
  const l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (lat >= 56 && lat < 64 && l >= 3 && l < 12) return 32;
  if (lat >= 72 && lat < 84 && l >= 0 && l < 42) return l < 9 ? 31 : l < 21 ? 33 : l < 33 ? 35 : 37;
  return Math.floor((l + 180) / 6) + 1;
}

function series(e) {
  const n = e.flattening / (2 - e.flattening), n2 = n * n, n3 = n2 * n, n4 = n3 * n;
  return {
    A: e.semiMajor / (1 + n) * (1 + n2 / 4 + n4 / 64),
    alpha: [n / 2 - 2 * n2 / 3 + 5 * n3 / 16 + 41 * n4 / 180, 13 * n2 / 48 - 3 * n3 / 5 + 557 * n4 / 1440, 61 * n3 / 240 - 103 * n4 / 140, 49561 * n4 / 161280],
    beta: [n / 2 - 2 * n2 / 3 + 37 * n3 / 96 - n4 / 360, n2 / 48 + n3 / 15 - 437 * n4 / 1440, 17 * n3 / 480 - 37 * n4 / 840, 4397 * n4 / 161280],
    ecc: Math.sqrt(e.flattening * (2 - e.flattening)),
  };
}

export function toUTM([lon, lat], { zone, ellipsoid = ELLIPSOIDS.WGS84 } = {}) {
  if (!(lat >= -80 && lat <= 84)) throw new RangeError('UTM covers latitudes from 80°S to 84°N');
  const z = zone ?? utmZone([lon, lat]);
  const { A, alpha, ecc } = series(ellipsoid);
  const dl = ((lon - (z * 6 - 183)) % 360 + 540) % 360 - 180;
  const phi = lat * RAD, lambda = dl * RAD;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - ecc * Math.atanh(ecc * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lambda)), eta = Math.atanh(Math.sin(lambda) / Math.sqrt(1 + t * t));
  let x = eta, y = xi;
  alpha.forEach((a, i) => {
    const k = 2 * (i + 1);
    x += a * Math.cos(k * xi) * Math.sinh(k * eta);
    y += a * Math.sin(k * xi) * Math.cosh(k * eta);
  });
  const hemisphere = lat >= 0 ? 'N' : 'S';
  return { zone: z, hemisphere, easting: FALSE_EASTING + K0 * A * x, northing: K0 * A * y + (hemisphere === 'S' ? FALSE_NORTHING : 0) };
}

export function fromUTM({ zone, hemisphere, easting, northing }, { ellipsoid = ELLIPSOIDS.WGS84 } = {}) {
  if (!Number.isInteger(zone) || zone < 1 || zone > 60) throw new RangeError('zone must be 1 to 60');
  if (hemisphere !== 'N' && hemisphere !== 'S') throw new TypeError("hemisphere must be 'N' or 'S'");
  const { A, beta, ecc } = series(ellipsoid);
  const xi = (northing - (hemisphere === 'S' ? FALSE_NORTHING : 0)) / (K0 * A), eta = (easting - FALSE_EASTING) / (K0 * A);
  let xi0 = xi, eta0 = eta;
  beta.forEach((b, i) => {
    const k = 2 * (i + 1);
    xi0 -= b * Math.sin(k * xi) * Math.cosh(k * eta);
    eta0 -= b * Math.cos(k * xi) * Math.sinh(k * eta);
  });
  const chi = Math.asin(Math.sin(xi0) / Math.cosh(eta0));
  // Recover geodetic latitude from conformal latitude by fixed-point iteration.
  let phi = chi;
  for (let i = 0; i < 8; i++) phi = Math.asin(Math.tanh(Math.atanh(Math.sin(chi)) + ecc * Math.atanh(ecc * Math.sin(phi))));
  const lon = zone * 6 - 183 + Math.atan2(Math.sinh(eta0), Math.cos(xi0)) / RAD;
  return [((lon + 540) % 360) - 180, phi / RAD];
}

const WEB_RADIUS = 6378137, WEB_LIMIT = 85.0511287798066;
/** EPSG:3857 metres. */
export function toWebMercator([lon, lat]) {
  if (!(Math.abs(lat) <= WEB_LIMIT + 1e-9)) throw new RangeError('latitude is outside the Web Mercator square');
  return [WEB_RADIUS * lon * RAD, WEB_RADIUS * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2))];
}
export function fromWebMercator([x, y]) {
  return [x / WEB_RADIUS / RAD, (2 * Math.atan(Math.exp(y / WEB_RADIUS)) - Math.PI / 2) / RAD];
}

/* ------------------------------------------------------------------ */
/* Universal Polar Stereographic (UPS) – polar complement of UTM.     */
/* Formulas follow Snyder / GeographicLib / PROJ (stereographic).     */
/* ------------------------------------------------------------------ */

const UPS_K0 = 0.994, UPS_FALSE = 2000000;

/**
 * Convert [lon, lat] to UPS { hemisphere, easting, northing }.
 * Formulas follow Snyder / GeographicLib PolarStereographic (k0 = 0.994).
 * Pure numeric – suitable for CPU and GPU.
 */
export function toUPS([lon, lat], { ellipsoid = ELLIPSOIDS.WGS84 } = {}) {
  const e = ellipsoid;
  const ecc = Math.sqrt(e.flattening * (2 - e.flattening));
  const hemisphere = lat >= 0 ? 'N' : 'S';
  const φ = Math.abs(lat) * RAD;                 // work with positive latitude
  const λ = lon * RAD;
  // Snyder 21-4 / GeographicLib: t = tan(π/4 − φ/2) / [(1−e sinφ)/(1+e sinφ)]^(e/2)
  const t = Math.tan(Math.PI / 4 - φ / 2) /
    Math.pow((1 - ecc * Math.sin(φ)) / (1 + ecc * Math.sin(φ)), ecc / 2);
  const ρ = 2 * e.semiMajor * UPS_K0 * t /
    Math.sqrt(Math.pow(1 + ecc, 1 + ecc) * Math.pow(1 - ecc, 1 - ecc));
  const easting = UPS_FALSE + ρ * Math.sin(λ);
  // Northing: for northern hemisphere decreases toward pole; southern is mirrored
  const northing = hemisphere === 'N'
    ? UPS_FALSE - ρ * Math.cos(λ)
    : UPS_FALSE + ρ * Math.cos(λ);
  return { hemisphere, easting, northing };
}

/**
 * Inverse of toUPS. Fixed-point iteration recovers geodetic latitude.
 */
export function fromUPS({ hemisphere, easting, northing }, { ellipsoid = ELLIPSOIDS.WGS84 } = {}) {
  if (hemisphere !== 'N' && hemisphere !== 'S') throw new TypeError("hemisphere must be 'N' or 'S'");
  const e = ellipsoid;
  const ecc = Math.sqrt(e.flattening * (2 - e.flattening));
  const dx = easting - UPS_FALSE;
  const dy = hemisphere === 'N' ? UPS_FALSE - northing : northing - UPS_FALSE;
  const ρ = Math.hypot(dx, dy);
  if (ρ < 1e-12) return [0, hemisphere === 'N' ? 90 : -90];
  const t = ρ * Math.sqrt(Math.pow(1 + ecc, 1 + ecc) * Math.pow(1 - ecc, 1 - ecc)) /
    (2 * e.semiMajor * UPS_K0);
  // Fixed-point: φ = π/2 − 2 atan( t * [(1−e sinφ)/(1+e sinφ)]^(e/2) )
  let φ = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 12; i++) {
    const s = Math.sin(φ);
    φ = Math.PI / 2 - 2 * Math.atan(t * Math.pow((1 - ecc * s) / (1 + ecc * s), ecc / 2));
  }
  if (hemisphere === 'S') φ = -φ;
  const λ = Math.atan2(dx, dy);
  return [((λ / RAD + 540) % 360) - 180, φ / RAD];
}
