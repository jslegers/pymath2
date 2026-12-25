/** Update the reviewed API snapshot and generated docs, then verify both. */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { surface, renderApi } from './api-surface.mjs';

const snapshotUrl = new URL('../tests/contract/api-snapshot.json', import.meta.url);
const docsUrl = new URL('../docs/API.md', import.meta.url);

const actual = await surface();
const rendered = await renderApi();
fs.writeFileSync(snapshotUrl, JSON.stringify(actual, null, 1) + '\n');
fs.writeFileSync(docsUrl, rendered);

const result = spawnSync(process.execPath, ['--test', 'tests/contract/api.test.js'], {
  cwd: new URL('../', import.meta.url),
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
