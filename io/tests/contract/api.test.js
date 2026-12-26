import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surface, renderApi } from '../../scripts/api-surface.mjs';

const snapshotFile = new URL('./api-snapshot.json', import.meta.url);
const apiFile = new URL('../../docs/API.md', import.meta.url);

const autoUpdate =
  process.env.UPDATE_API_SNAPSHOT === '1' ||
  process.env.PYMATH_AUTO_UPDATE_SNAPSHOT === '1';

function normalize(obj) {
  return Object.fromEntries(
    Object.entries(obj || {}).map(([k, v]) => [k, [...(v || [])].sort()]),
  );
}

function formatExportDiff(actual, expected) {
  const lines = [];
  const allKeys = new Set([...Object.keys(actual), ...Object.keys(expected)]);
  for (const key of [...allKeys].sort()) {
    const a = new Set(actual[key] || []);
    const e = new Set(expected[key] || []);
    const added = [...a].filter((x) => !e.has(x)).sort();
    const removed = [...e].filter((x) => !a.has(x)).sort();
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
  let actual;
  try {
    actual = await surface();
  } catch (err) {
    assert.fail(
      `surface() failed while reading package exports: ${err.message}\n${err.stack}\n` +
        'Hint: ensure workspace dependencies are installed (npm ci).',
    );
  }

  const normalized = normalize(actual);
  const serialized = JSON.stringify(normalized, null, 1) + '\n';

  if (autoUpdate) {
    fs.mkdirSync(new URL('.', snapshotFile), { recursive: true });
    fs.writeFileSync(snapshotFile, serialized);
    console.log(`api-snapshot: wrote ${snapshotFile.pathname}`);
  }

  let expected;
  try {
    expected = normalize(JSON.parse(fs.readFileSync(snapshotFile, 'utf8')));
  } catch (err) {
    if (autoUpdate) {
      expected = normalized;
    } else {
      assert.fail(
        `API snapshot missing or unreadable (${snapshotFile.pathname}): ${err.message}\n` +
          'Run: UPDATE_API_SNAPSHOT=1 npm test   (or commit with the pre-commit hook)',
      );
    }
  }

  if (JSON.stringify(normalized) !== JSON.stringify(expected)) {
    if (autoUpdate) {
      fs.writeFileSync(snapshotFile, serialized);
      console.log(`api-snapshot: updated ${snapshotFile.pathname}`);
    } else {
      const detail = formatExportDiff(normalized, expected);
      assert.fail(
        detail +
          '\n\nAuto-fix on commit: git commit (pre-commit sets PYMATH_AUTO_UPDATE_SNAPSHOT=1)\n' +
          'Or locally: UPDATE_API_SNAPSHOT=1 npm test\n' +
          'actual keys: ' + JSON.stringify(Object.keys(normalized)) + '\n' +
          'expected keys: ' + JSON.stringify(Object.keys(expected)),
      );
    }
  }
});

test('docs/API.md is regenerated from live exports', async () => {
  let generated;
  try {
    generated = await renderApi();
  } catch (err) {
    assert.fail(`renderApi() failed: ${err.message}\n${err.stack}`);
  }
  fs.mkdirSync(new URL('.', apiFile), { recursive: true });
  fs.writeFileSync(apiFile, generated);
  const committed = fs.readFileSync(apiFile, 'utf8');
  assert.equal(committed, generated);
  assert.match(committed, /^# .+ API reference/m);
});
