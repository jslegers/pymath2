import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toUTM, fromUTM, utmZone, toWebMercator, fromWebMercator, geodeticToECEF, ecefToGeodetic, ELLIPSOIDS, sphericalPolygonArea, greatCircleDestination, rhumbDistance, rhumbBearing, rhumbDestination, crossTrackDistance } from '@pymath/geometry';

const ref = JSON.parse(fs.readFileSync(new URL('../fixtures/geodesy-reference.json', import.meta.url), 'utf8'));
const near = (actual, expected, tolerance, label = '') => assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual} vs ${expected}`);
const samePlace = ([a, b], [c, d], tolerance) => { near(((a - c + 540) % 360) - 180, 0, tolerance, 'lon'); near(b, d, tolerance, 'lat'); };

test('UTM agrees with PROJ to a millimetre and round-trips', () => {
  for (const r of ref.utm) {
    const got = toUTM(r.point);
    assert.equal(got.zone, r.zone, String(r.point));
    near(got.easting, r.easting, 1e-3, 'easting');
    near(got.northing, r.northing, 1e-3, 'northing');
    samePlace(fromUTM(got), r.point, 1e-8);
  }
  assert.equal(utmZone([5, 60]), 32);
  assert.throws(() => toUTM([0, 85]), RangeError);
  assert.throws(() => fromUTM({ zone: 61, hemisphere: 'N', easting: 0, northing: 0 }), RangeError);
  assert.throws(() => fromUTM({ zone: 31, hemisphere: 'X', easting: 0, northing: 0 }), TypeError);
});

test('Earth-centred conversion agrees with PROJ and round-trips', () => {
  for (const r of ref.ecef) {
    geodeticToECEF(r.point, r.height).forEach((v, i) => near(v, r.xyz[i], 1e-4));
    const back = ecefToGeodetic(r.xyz);
    samePlace([back.lon, back.lat], r.point, 1e-8);
    near(back.height, r.height, 1e-3, 'height');
  }
  near(ecefToGeodetic([0, 0, -ELLIPSOIDS.WGS84.semiMinor]).height, 0, 1e-6);
});

test('Web Mercator agrees with PROJ and round-trips', () => {
  for (const r of ref.webMercator) {
    toWebMercator(r.point).forEach((v, i) => near(v, r.xy[i], 1e-6));
    samePlace(fromWebMercator(r.xy), r.point, 1e-9);
  }
});

test('great-circle destinations and areas agree with GeographicLib', () => {
  for (const r of ref.destination) samePlace(greatCircleDestination(r.point, r.bearing, r.distance), r.end, 1e-7);
  for (const r of ref.area) near(sphericalPolygonArea(r.ring) / r.area, 1, 1e-8, JSON.stringify(r.ring));
  assert.throws(() => sphericalPolygonArea([[0, 0], [1, 1]]), TypeError);
});

test('rhumb lines are self-consistent, including across the antimeridian', () => {
  for (const [a, b] of [[[4, 51], [-74, 40]], [[170, 10], [-170, 20]], [[0, 30], [60, 30]], [[10, -20], [10, 40]]]) {
    samePlace(rhumbDestination(a, rhumbBearing(a, b), rhumbDistance(a, b)), b, 1e-8);
  }
  near(rhumbDistance([179, 0], [-179, 0]), 2 * Math.PI / 180 * 6371008.8, 1e-6);
  near(rhumbBearing([0, 30], [60, 30]), 90, 1e-9);
  assert.throws(() => rhumbDestination([0, 89], 0, 500_000), RangeError);
});

test('cross-track distance is signed and zero on the track', () => {
  const degree = Math.PI / 180 * 6371008.8;
  near(crossTrackDistance([5, 1], [0, 0], [10, 0]), -degree, 1e-6);
  near(crossTrackDistance([5, -1], [0, 0], [10, 0]), degree, 1e-6);
  near(crossTrackDistance([5, 0], [0, 0], [10, 0]), 0, 1e-6);
});
