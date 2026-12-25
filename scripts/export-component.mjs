/** Puts one component's history on its own branch, ready to push to a separate repository. */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
const name = process.argv[2];
if (!name || !fs.existsSync(`${name}/package.json`)) {
  console.error('usage: npm run export -- <component>');
  process.exit(1);
}
execFileSync('git', ['subtree', 'split', `--prefix=${name}`, '-b', `export/${name}`], { stdio: 'inherit' });
console.log(`\nPush it with:\n  git push git@github.com:<owner>/pymath-${name}.git export/${name}:main`);
