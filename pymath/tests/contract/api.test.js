import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surface, renderApi } from '../../scripts/api-surface.mjs';

const snapshotFile = new URL('./api-snapshot.json', import.meta.url);
const apiFile = new URL('../../docs/API.md', import.meta.url);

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
    throw new Error(`API snapshot missing or unreadable (${snapshotFile.pathname}): ${err.message}`);
  }

  const normalize = obj => Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, [...v].sort()]),
  );
  const a = normalize(actual);
  const e = normalize(expected);
  assert.deepEqual(a, e, formatExportDiff(a, e));
});

test('docs/API.md is regenerated from live exports', async () => {
  // Always rewrite so the umbrella API reference cannot stay stale.
  const generated = await renderApi();
  fs.mkdirSync(new URL('.', apiFile), { recursive: true });
  fs.writeFileSync(apiFile, generated);
  const committed = fs.readFileSync(apiFile, 'utf8');
  assert.equal(committed, generated);
  assert.match(committed, /^# .+ API reference/m);
});
