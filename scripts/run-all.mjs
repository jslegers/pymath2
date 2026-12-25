/** Runs one npm script in every component and reports all results, not just the first failure. */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
const task = process.argv[2] ?? 'test';
const components = fs.readdirSync('.', { withFileTypes: true })
  .filter(e => e.isDirectory() && e.name !== 'node_modules' && fs.existsSync(`${e.name}/package.json`))
  .map(e => e.name);
if (!components.length) throw new Error('no components found');

const inActions = !!process.env.GITHUB_ACTIONS;
const results = components.map(name => {
  console.log(inActions ? `::group::${name}: ${task}` : `\n=== ${name}: ${task}`);
  const started = Date.now();
  const ok = spawnSync('npm', ['run', task], { cwd: name, stdio: 'inherit', shell: process.platform === 'win32' }).status === 0;
  if (inActions) console.log('::endgroup::');
  if (inActions && !ok) console.log(`::error title=${name}::npm run ${task} failed`);
  return { name, ok, seconds: ((Date.now() - started) / 1000).toFixed(1) };
});

const table = ['| Component | Result | Seconds |', '| --- | --- | --- |', ...results.map(r => `| ${r.name} | ${r.ok ? 'pass' : 'FAIL'} | ${r.seconds} |`)].join('\n');
console.log(`\n${table}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### npm run ${task}\n\n${table}\n`);
process.exit(results.every(r => r.ok) ? 0 : 1);
