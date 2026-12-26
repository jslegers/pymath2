/** Run one npm script in every component and retain actionable test/coverage diagnostics. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const task = process.argv[2] ?? 'test';
const components = fs.readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && entry.name !== 'node_modules' && fs.existsSync(path.join(root, entry.name, 'package.json')))
  .map(entry => entry.name).sort();
if (!components.length) throw new Error(`No component packages found in ${root}`);

const inActions = process.env.GITHUB_ACTIONS === 'true';
const parseCoverage = output => {
  // Node's built-in test runner prints a table row such as:
  // # all files       | 85.98 | 72.91 | 70.05 |
  // Accept optional percent signs and whitespace to tolerate Node versions.
  const lines = output.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = lines[i].match(/^\s*#?\s*all files\s*\|\s*([\d.]+)%?\s*\|\s*([\d.]+)%?\s*\|\s*([\d.]+)%?\s*\|?/i);
    if (match) return { lines: Number(match[1]), branches: Number(match[2]), functions: Number(match[3]) };
  }
  // Fallback for alternate reporters that print a compact summary.
  const compact = [...output.matchAll(/all files\s*[:|]\s*([\d.]+)%\s*[,|/]\s*([\d.]+)%\s*[,|/]\s*([\d.]+)%/gi)].at(-1);
  return compact ? { lines: Number(compact[1]), branches: Number(compact[2]), functions: Number(compact[3]) } : null;
};

const results = components.map(name => {
  const heading = `${name}: ${task}`;
  console.log(inActions ? `::group::${heading}` : `\n=== ${heading}`);
  const started = Date.now();
  const result = spawnSync('npm', ['run', task], {
    cwd: path.join(root, name), encoding: 'utf8', shell: process.platform === 'win32',
    env: process.env, maxBuffer: 32 * 1024 * 1024,
  });
  const stdout = result.stdout ?? '', stderr = result.stderr ?? '';
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  const ok = !result.error && result.status === 0;
  const output = `${stdout}\n${stderr}`;
  const coverage = parseCoverage(output);
  const threshold = [...output.matchAll(/# Error: ([^\n]*coverage[^\n]*)/gi)].at(-1)?.[1];
  const failures = [...output.matchAll(/not ok \d+ - ([^\n]+)/g)].map(match => match[1]);
  const outputLines = output.split(/\r?\n/);
  const failureContext = [];
  for (let i = 0; i < outputLines.length; i++) {
    if (/^not ok \d+ - /.test(outputLines[i])) failureContext.push(...outputLines.slice(i, Math.min(i + 10, outputLines.length)));
  }
  const diagnosticLines = [...new Set([
    ...outputLines.filter(line => /^(?:# Error:|#\s+\S+\.js\s+\||npm error|Error:|TypeError:|RangeError:|SyntaxError:)/i.test(line)),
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
    coverage, threshold, failures, diagnosticLines: diagnosticLines.slice(-40),
  };
});

const pct = value => value == null ? 'N/A' : `${value.toFixed(2)}%`;
const table = [
  '| Component | Result | Lines covered | Branches covered | Functions covered | Seconds |',
  '| --- | --- | ---: | ---: | ---: | ---: |',
  ...results.map(r => `| ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${pct(r.coverage?.lines)} | ${pct(r.coverage?.branches)} | ${pct(r.coverage?.functions)} | ${r.seconds} |`),
].join('\n');
const measured = results.filter(r => r.coverage);
const average = key => measured.length ? measured.reduce((sum, r) => sum + r.coverage[key], 0) / measured.length : null;
const overall = `**Workspace component-average coverage:** lines ${pct(average('lines'))}, branches ${pct(average('branches'))}, functions ${pct(average('functions'))} (${measured.length}/${results.length} components reported coverage). This is an unweighted average of component percentages, not a combined statement/line count.`;
console.log(`\n${table}\n\n${overall}`);

const failed = results.filter(r => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length} component(s) failed: npm run ${task}`);
  for (const r of failed) {
    const reason = r.spawnError ? `could not start process: ${r.spawnError}` : r.signal ? `terminated by signal ${r.signal}` : `exited with code ${r.status}`;
    console.error(`\n[${r.name}] ${reason}`);
    if (r.coverage) console.error(`  Coverage: lines ${pct(r.coverage.lines)}, branches ${pct(r.coverage.branches)}, functions ${pct(r.coverage.functions)}`);
    else console.error('  Coverage: N/A (the test runner did not emit a coverage summary)');
    if (r.threshold) console.error(`  Coverage gate: ${r.threshold}`);
    if (r.failures.length) console.error(`  Failed tests: ${r.failures.join('; ')}`);
    if (r.diagnosticLines.length) {
      console.error('  Diagnostics:');
      for (const line of r.diagnosticLines) console.error(`    ${line}`);
    }
  }
  console.error(`\nRe-run a failing component: npm run ${task} --workspace @pymath/${failed[0].name}`);
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const details = results.map(r => `\n#### ${r.name}\n\n- Result: ${r.ok ? 'PASS' : 'FAIL'}\n- Coverage: lines ${pct(r.coverage?.lines)}, branches ${pct(r.coverage?.branches)}, functions ${pct(r.coverage?.functions)}\n${r.threshold ? `- Coverage gate: ${r.threshold}\n` : ''}${r.failures.length ? `- Failed tests: ${r.failures.join('; ')}\n` : ''}${r.spawnError ? `- Process error: ${r.spawnError}\n` : ''}`).join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### npm run ${task}\n\n${table}\n\n${overall}\n${details}\n`);
}
process.exit(failed.length ? 1 : 0);
