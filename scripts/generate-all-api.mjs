/** Regenerate docs/API.md for every component that ships generate-api.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
for (const name of fs.readdirSync(root).sort()) {
  const gen = path.join(root, name, 'scripts', 'generate-api.mjs');
  if (!fs.existsSync(gen)) continue;
  console.log(`docs: ${name}`);
  const r = spawnSync(process.execPath, [gen], { cwd: path.join(root, name), stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
process.exit(failed ? 1 : 0);
