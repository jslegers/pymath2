import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surface, renderApi } from '../../scripts/api-surface.mjs';

const snapshotFile = new URL('./api-snapshot.json', import.meta.url);

function formatExportDiff(actual, expected) {
  const lines = [];
  const allKeys = new Set([...Object.keys(actual), ...Object.keys(expected)]);
  for (const key of [...allKeys].sort()) {
    const a = new Set(actual[key] || []);
    const e = new Set(expected[key] || []);
    const added = [...a].filter(x => !e.has(x)).sort();
    const removed = [...e].filter(x => !a.has(x)).sort();
    if (!actual[key]) lines.push(`  module removed: ${key}`);
    else if (!expected[key]) lines.push(`  module added: ${key} (${a.size} exports)`);
    if (added.length) lines.push(`  + ${key}: ${added.join(', ')}`);
    if (removed.length) lines.push(`  - ${key}: ${removed.join(', ')}`);
  }
  return lines.length
    ? `exports changed — review the diff, then run \`npm run api:update\`:\n${lines.join('\n')}`
    : 'exports changed: review, then run `npm run api:update`';
}

test('public export surface matches the committed snapshot', async () => {
  const actual = await surface();
  if (process.env.UPDATE_API_SNAPSHOT) {
    fs.writeFileSync(snapshotFile, JSON.stringify(actual, null, 1) + '\n');
  }
  let expected;
  try {
    expected = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
  } catch (err) {
    throw new Error(`API snapshot missing or unreadable at ${snapshotFile.pathname}: ${err.message}\nRun \`npm run api:update\` to create it.`);
  }
  assert.deepEqual(actual, expected, formatExportDiff(actual, expected));
});

test('docs/API.md is up to date', async () => {
  const docsPath = new URL('../../docs/API.md', import.meta.url);
  let committed;
  try {
    committed = fs.readFileSync(docsPath, 'utf8');
  } catch (err) {
    throw new Error(`docs/API.md missing: ${err.message}\nRun \`npm run docs\` to generate it.`);
  }
  const rendered = await renderApi();
  assert.equal(
    committed,
    rendered,
    'docs/API.md is out of date with the current exports.\nRun `npm run docs` (or `npm run api:update`) to regenerate it.',
  );
});

test('legacy component subpaths use explicit exports', () => {
  // These umbrella compatibility entry points intentionally expose a frozen
  // allowlist. `export *` would make unrelated component releases expand the
  // umbrella API without an explicit compatibility review.
  for (const file of ['vision.js', 'pyplot.js']) {
    const source = fs.readFileSync(
      new URL(`../../src/subpaths/${file}`, import.meta.url),
      'utf8',
    );
    assert.doesNotMatch(
      source,
      /^\s*export\s+\*\s+from\s/m,
      `${file} must keep an explicit compatibility export list`,
    );
  }
});

test('geometry exports stay within the geometry entry point', async () => {
  const [geometry, componentGeometry, accel, root] = await Promise.all([
    import('pymath/geometry'),
    import('@pymath/geometry'),
    import('pymath/accel'),
    import('pymath'),
  ]);

  // The compatibility subpath is a reviewed allowlist, not a wildcard barrel.
  assert.deepEqual(Object.keys(geometry).sort(), Object.keys(componentGeometry).sort());
  const source = fs.readFileSync(
    new URL('../../src/subpaths/geometry.js', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(source, /^\s*export\s+\*\s+from\s/m);

  // Geometry symbols must not leak into unrelated public surfaces. The root
  // package exposes geometry only as the deliberate `geometry` namespace.
  const geometryOnly = [
    'GeoPolygon', 'Geometry', 'GeometryCollection', 'LineString', 'LinearRing',
    'MultiLineString', 'MultiPoint', 'MultiPolygon', 'Point', 'asGeometry',
    'geometryArea', 'geometryBounds', 'geometryBuffer', 'geometryCentroid',
    'geometryLength', 'getCoordinates', 'getParts', 'lineInterpolatePoint',
    'lineLocatePoint', 'nearestPoints', 'representativePoint', 'segmentize',
  ];
  for (const name of geometryOnly) {
    assert.ok(name in geometry, `pymath/geometry is missing ${name}`);
    assert.ok(!(name in accel), `geometry export ${name} leaked into pymath/accel`);
    assert.ok(!(name in root), `geometry export ${name} leaked into the pymath root`);
  }
  assert.ok(root.geometry, 'pymath root should expose the geometry namespace');
});
