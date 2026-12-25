/** Runs one npm script in every component and reports all results, not just the first failure. */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

process.chdir(new URL('..', import.meta.url).pathname);
const task = process.argv[2] ?? 'test';
const components = fs.readdirSync('.', { withFileTypes: true })
  .filter(e => e.isDirectory() && e.name !== 'node_modules' && fs.existsSync(`${e.name}/package.json`))
  .map(e => e.name)
  .sort();
if (!components.length) throw new Error('no components found');

const inActions = !!process.env.GITHUB_ACTIONS;
const results = components.map(name => {
  console.log(inActions ? `::group::${name}: ${task}` : `\n=== ${name}: ${task}`);
  const started = Date.now();
  const result = spawnSync('npm', ['run', task], {
    cwd: name,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    env: process.env,
  });
  // Stream child output so developers still see per-package logs
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  const ok = result.status === 0;
  if (inActions) console.log('::endgroup::');
  if (inActions && !ok) console.log(`::error title=${name}::npm run ${task} failed`);
  return {
    name,
    ok,
    seconds: ((Date.now() - started) / 1000).toFixed(1),
    status: result.status,
    signal: result.signal,
  };
});

const table = [
  '| Component | Result | Seconds |',
  '| --- | --- | --- |',
  ...results.map(r => `| ${r.name} | ${r.ok ? 'pass' : 'FAIL'} | ${r.seconds} |`),
].join('\n');
console.log(`\n${table}`);

const failed = results.filter(r => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length} component(s) failed \`npm run ${task}\`:`);
  for (const r of failed) {
    const detail = r.signal ? `killed by ${r.signal}` : `exit ${r.status}`;
    console.error(`  • ${r.name} (${detail})`);
  }
  console.error(`\nHint: re-run a single package for details, e.g.`);
  console.error(`  npm run ${task} -w ${failed[0].name}`);
  if (task === 'test') {
    console.error(`Common fixes:`);
    console.error(`  • API surface drift → cd <pkg> && npm run api:update`);
    console.error(`  • docs/API.md drift → cd <pkg> && npm run docs`);
    console.error(`  • missing deps     → npm install (from workspace root)`);
  }
}

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### npm run ${task}\n\n${table}\n`);
}
process.exit(failed.length ? 1 : 0);
