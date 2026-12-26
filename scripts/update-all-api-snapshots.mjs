/**
 * Regenerate docs/API.md and tests/contract/api-snapshot.json for every component.
 * Used by pre-commit so export surface changes never fail commits.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = {
  ...process.env,
  UPDATE_API_SNAPSHOT: '1',
  PYMATH_AUTO_UPDATE_SNAPSHOT: '1',
};

let failed = 0;
const updated = [];

for (const name of fs.readdirSync(root).sort()) {
  const dir = path.join(root, name);
  if (!fs.statSync(dir).isDirectory()) continue;
  if (!fs.existsSync(path.join(dir, 'package.json'))) continue;

  const gen = path.join(dir, 'scripts', 'generate-api.mjs');
  const apiTest = path.join(dir, 'tests', 'contract', 'api.test.js');
  const snapshot = path.join(dir, 'tests', 'contract', 'api-snapshot.json');
  const apiMd = path.join(dir, 'docs', 'API.md');

  if (fs.existsSync(gen)) {
    process.stdout.write(`docs: ${name} ... `);
    const r = spawnSync(process.execPath, [gen], { cwd: dir, env, encoding: 'utf8' });
    if (r.status !== 0) {
      console.log('FAIL');
      console.error((r.stderr || r.stdout || '').slice(-2000));
      failed++;
    } else {
      console.log('ok');
      if (fs.existsSync(apiMd)) updated.push(path.relative(root, apiMd));
    }
  }

  if (fs.existsSync(apiTest)) {
    process.stdout.write(`snapshot: ${name} ... `);
    const r = spawnSync(
      process.execPath,
      ['--test', 'tests/contract/api.test.js'],
      { cwd: dir, env, encoding: 'utf8' },
    );
    if (r.status !== 0) {
      console.log('FAIL');
      console.error((r.stdout || r.stderr || '').split('\n').slice(-40).join('\n'));
      failed++;
    } else {
      console.log('ok');
      if (fs.existsSync(snapshot)) updated.push(path.relative(root, snapshot));
      if (fs.existsSync(apiMd)) updated.push(path.relative(root, apiMd));
    }
  }
}

const uniq = [...new Set(updated)].sort();
console.log(`\nUpdated ${uniq.length} file(s). Failures: ${failed}`);
for (const f of uniq) console.log(`  ${f}`);
process.exit(failed ? 1 : 0);
