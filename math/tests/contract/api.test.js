import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surface, renderApi } from '../../scripts/api-surface.mjs';

const snapshotFile = new URL('./api-snapshot.json', import.meta.url);

test('public export surface matches the committed snapshot', async () => {
  const actual = await surface();
  if (process.env.UPDATE_API_SNAPSHOT) fs.writeFileSync(snapshotFile, JSON.stringify(actual, null, 1) + '\n');
  assert.deepEqual(actual, JSON.parse(fs.readFileSync(snapshotFile, 'utf8')), 'exports changed: review, then run `npm run api:update`');
});

test('docs/API.md is up to date', async () => {
  const committed = fs.readFileSync(new URL('../../docs/API.md', import.meta.url), 'utf8');
  assert.equal(committed, await renderApi(), 'run `npm run docs`');
});
