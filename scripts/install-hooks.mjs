/** Enables the pre-commit hook when this folder is itself a git repository. Runs on `npm install`. */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
if (fs.existsSync('.git')) execFileSync('git', ['config', 'core.hooksPath', '.githooks']);
