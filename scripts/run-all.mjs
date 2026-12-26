/** Run one npm script in every component and retain actionable failure diagnostics. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const task = process.argv[2] ?? 'test';
const components = fs.readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && entry.name !== 'node_modules' && fs.existsSync(path.join(root, entry.name, 'package.json')))
  .map(entry => entry.name)
  .sort();
if (!components.length) throw new Error(`No component packages found in ${root}`);

const inActions = process.env.GITHUB_ACTIONS === 'true';
const results = components.map(name => {
  const heading = `${name}: ${task}`;
  console.log(inActions ? `::group::${heading}` : `\n=== ${heading}`);
  const started = Date.now();
  const result = spawnSync('npm', ['run', task], {
    cwd: path.join(root, name), encoding: 'utf8', shell: process.platform === 'win32',
    env: process.env, maxBuffer: 16 * 1024 * 1024,
  });
  const stdout = result.stdout ?? '';
  const stderr = result.stderr ?? '';
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  const ok = !result.error && result.status === 0;
  const output = `${stdout}\n${stderr}`;
  const coverage = [...output.matchAll(/#\s+all files\s+\|\s+([\d.]+)%?\s+\|\s+([\d.]+)%?\s+\|\s+([\d.]+)%?/g)].at(-1);
  const threshold = [...output.matchAll(/# Error: ([^\n]*coverage[^\n]*)/gi)].at(-1)?.[1];
  const failures = [...output.matchAll(/not ok \d+ - ([^\n]+)/g)].map(match => match[1]);
  const outputLines = output.split(/\r?\n/);
  const failureContext = [];
  for (let i = 0; i < outputLines.length; i++) {
    if (/^not ok \d+ - /.test(outputLines[i])) failureContext.push(...outputLines.slice(i, Math.min(i + 9, outputLines.length)));
  }
  const diagnosticLines = [...new Set([
    ...outputLines.filter(line => /^(?:# Error:|#\s+\S+\.js\s+\||npm error|Error:|TypeError:|RangeError:|SyntaxError:)/.test(line)),
    ...failureContext,
  ])];
  if (inActions) console.log('::endgroup::');
  if (inActions && !ok) {
    const message = (result.error?.message ?? threshold ?? `exit ${result.status ?? result.signal ?? 'unknown'}`).replace(/[\r\n]/g, ' ').slice(0, 400);
    console.log(`::error title=${name} ${task}::${message}`);
  }
  return {
    name, ok, seconds: ((Date.now() - started) / 1000).toFixed(1),
    status: result.status, signal: result.signal, spawnError: result.error?.message,
    coverage: coverage ? { lines: coverage[1], branches: coverage[2], functions: coverage[3] } : null,
    threshold, failures, diagnosticLines: diagnosticLines.slice(-40),
  };
});

const table = [
  '| Component | Result | Seconds | Coverage (L/B/F) |',
  '| --- | --- | ---: | ---: |',
  ...results.map(r => `| ${r.name} | ${r.ok ? 'pass' : 'FAIL'} | ${r.seconds} | ${r.coverage ? `${r.coverage.lines}/${r.coverage.branches}/${r.coverage.functions}%` : '—'} |`),
].join('\n');
console.log(`\n${table}`);

const failed = results.filter(result => !result.ok);
if (failed.length) {
  console.error(`\n${failed.length} component(s) failed: npm run ${task}`);
  for (const result of failed) {
    const reason = result.spawnError ? `could not start process: ${result.spawnError}`
      : result.signal ? `terminated by signal ${result.signal}` : `exited with code ${result.status}`;
    console.error(`\n[${result.name}] ${reason}`);
    if (result.failures.length) console.error(`  Failed tests: ${result.failures.join('; ')}`);
    if (result.coverage) console.error(`  Coverage: lines ${result.coverage.lines}%, branches ${result.coverage.branches}%, functions ${result.coverage.functions}%`);
    if (result.threshold) console.error(`  Coverage gate: ${result.threshold}`);
    if (result.diagnosticLines.length) {
      console.error('  Diagnostics:');
      for (const line of result.diagnosticLines) console.error(`    ${line}`);
    }
  }
  console.error(`\nRe-run the failing package with full output: npm run ${task} --workspace @pymath/${failed[0].name}`);
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const details = failed.map(result => `\n#### ${result.name}\n\n- Result: failed (${result.spawnError ?? `exit ${result.status ?? result.signal}`})\n${result.coverage ? `- Coverage: lines ${result.coverage.lines}%, branches ${result.coverage.branches}%, functions ${result.coverage.functions}%\n` : ''}${result.threshold ? `- Gate: ${result.threshold}\n` : ''}${result.failures.length ? `- Failed tests: ${result.failures.join('; ')}\n` : ''}${result.diagnosticLines.length ? `\n\`\`\`text\n${result.diagnosticLines.join('\n')}\n\`\`\`\n` : ''}`).join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### npm run ${task}\n\n${table}\n${details}\n`);
}
process.exit(failed.length ? 1 : 0);
