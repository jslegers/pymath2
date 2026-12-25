import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

let count = 0;
for (const dir of ['src', 'tests', 'scripts']) {
  for (const file of readdirSync(dir, { recursive: true })) {
    if (!/\.m?js$/.test(file) || file.includes('pkg/')) continue;
    const result = spawnSync(process.execPath, ['--check', `${dir}/${file}`], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(1);
    count++;
  }
}
console.log(`Syntax OK: ${count} files`);
