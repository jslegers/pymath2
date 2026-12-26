import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surface, renderApi } from '../../scripts/api-surface.mjs';

const snapshotFile = new URL('./api-snapshot.json', import.meta.url);
const apiFile = new URL('../../docs/API.md', import.meta.url);

function formatExportDiff(actual, expected) {
  const lines = [];
  const keys = new Set([...Object.keys(actual ?? {}), ...Object.keys(expected ?? {})]);
  for (const key of [...keys].sort()) {
    const a = new Set(actual?.[key] ?? []);
    const e = new Set(expected?.[key] ?? []);
    const missing = [...e].filter(x => !a.has(x)).sort();
    const extra = [...a].filter(x => !e.has(x)).sort();
    if (missing.length || extra.length) {
      lines.push(`  ${key}:`);
      if (missing.length) lines.push(`    in snapshot but not runtime: ${missing.join(', ')}`);
      if (extra.length) lines.push(`    in runtime but not snapshot: ${extra.join(', ')}`);
    }
  }
  return lines.length ? lines.join('\n') : '  (names match)';
}

test('public export surface matches the committed snapshot', async () => {
  let actual;
  try {
    actual = await surface();
  } catch (err) {
    assert.fail(
      `surface() failed while reading package exports: ${err.message}\n${err.stack}\n` +
      `Hint: ensure workspace dependencies are installed (npm ci).`,
    );
  }
  if (process.env.UPDATE_API_SNAPSHOT) {
    fs.writeFileSync(snapshotFile, JSON.stringify(actual, null, 1) + '\n');
  }
  let expected;
  try {
    expected = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
  } catch (err) {
    assert.fail(`Could not read API snapshot ${snapshotFile.pathname}: ${err.message}`);
  }

  const normalize = obj => Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [k, [...v].sort()]),
  );
  const a = normalize(actual);
  const e = normalize(expected);
  if (JSON.stringify(a) !== JSON.stringify(e)) {
    assert.fail(
      `Public exports changed.\n${formatExportDiff(a, e)}\n` +
      `Fix: UPDATE_API_SNAPSHOT=1 npm test\n` +
      `Runtime:\n${JSON.stringify(a, null, 2)}\n` +
      `Snapshot:\n${JSON.stringify(e, null, 2)}`,
    );
  }
});

test('docs/API.md is regenerated from live exports', async () => {
  // Always rewrite API.md from exports so the file cannot stay stale after a test run.
  let generated;
  try {
    generated = await renderApi();
  } catch (err) {
    assert.fail(`renderApi() failed: ${err.message}\n${err.stack}`);
  }
  fs.mkdirSync(new URL('.', apiFile), { recursive: true });
  fs.writeFileSync(apiFile, generated);

  const committed = fs.readFileSync(apiFile, 'utf8');
  assert.equal(committed, generated, 'docs/API.md write verification failed');
  assert.match(committed, /^# .+ API reference/m);

  // Ensure every export name is documented
  let actual;
  try {
    actual = await surface();
  } catch (err) {
    assert.fail(`surface() failed: ${err.message}`);
  }
  const missing = [];
  for (const [specifier, names] of Object.entries(actual)) {
    for (const name of names) {
      const needle = name === 'default' ? '`default`' : `\`${name}`;
      if (!committed.includes(needle)) missing.push(`${specifier}:${name}`);
    }
  }
  assert.equal(missing.length, 0, `API.md missing exports after regenerate:\n  ${missing.join('\n  ')}`);
});
