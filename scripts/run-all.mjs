/** Run a workspace script with concise PASS/FAIL summaries and actionable failure diagnostics. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const task = process.argv[2] ?? 'test';
const coverageTask = task === 'test:coverage';
const components = fs.readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && entry.name !== 'node_modules' && fs.existsSync(path.join(root, entry.name, 'package.json')))
  .map(entry => entry.name).sort();
if (!components.length) throw new Error(`No component packages found in ${root}`);

const inActions = process.env.GITHUB_ACTIONS === 'true';
const results = [];

function parseCoverage(output) {
  const lines = output.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^\s*#?\s*all files\s*\|\s*([\d.]+)%?\s*\|\s*([\d.]+)%?\s*\|\s*([\d.]+)%?/i);
    if (m) return { lines: Number(m[1]), branches: Number(m[2]), functions: Number(m[3]) };
  }
  const m = [...output.matchAll(/all files\s*[:|]\s*([\d.]+)%\s*[,|/]\s*([\d.]+)%\s*[,|/]\s*([\d.]+)%/gi)].at(-1);
  return m ? { lines: Number(m[1]), branches: Number(m[2]), functions: Number(m[3]) } : null;
}

function diagnostics(output) {
  const lines = output.split(/\r?\n/);
  const selected = [];
  const seen = new Set();
  const add = line => { const s = line.trimEnd(); if (s && !seen.has(s)) { seen.add(s); selected.push(s); } };
  // Preserve TAP failure blocks, assertion diffs, stack traces, and npm lifecycle details.
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      /^not ok \d+ - /.test(line) ||
      /^\s+error: /.test(line) ||
      /^\s+code: /.test(line) ||
      /^\s+stack: /.test(line) ||
      /^(?:npm error|Error:|TypeError:|RangeError:|SyntaxError:|AssertionError|# Error:)/i.test(line) ||
      /ERR_[A-Z0-9_]+/.test(line) ||
      /AssertionError/.test(line) ||
      /Expected values to be/.test(line) ||
      /Public exports changed/.test(line) ||
      /docs\/API\.md is stale/.test(line)
    ) {
      for (let j = Math.max(0, i - 2); j < Math.min(lines.length, i + 40); j++) add(lines[j]);
    }
  }
  if (!selected.length) for (const line of lines.slice(-50)) add(line);
  return selected.slice(-200);
}

for (const name of components) {
  const started = Date.now();
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(command, ['run', task], {
    cwd: path.join(root, name), encoding: 'utf8', shell: process.platform === 'win32',
    env: process.env, maxBuffer: 64 * 1024 * 1024,
  });
  const stdout = result.stdout ?? '', stderr = result.stderr ?? '';
  const output = `${stdout}\n${stderr}`;
  const ok = !result.error && result.status === 0;
  const seconds = ((Date.now() - started) / 1000).toFixed(2);
  const item = {
    name, ok, seconds, status: result.status, signal: result.signal,
    spawnError: result.error?.message, coverage: coverageTask ? parseCoverage(output) : null,
    diagnostics: ok ? [] : diagnostics(output),
    command: `npm run ${task} (cwd: ${name}/)`,
  };
  results.push(item);

  const label = `${name}: ${ok ? 'PASS' : 'FAIL'} (${seconds}s)`;
  console.log(inActions ? `::notice title=${name}::${label}` : label);
  if (!ok) {
    if (inActions) console.log(`::group::${name} failure details`);
    console.error(`\n--- ${name}: ${item.command} ---`);
    console.error(item.spawnError ? `Unable to start process: ${item.spawnError}` :
      item.signal ? `Process terminated by signal ${item.signal}` : `Process exited with code ${item.status ?? 'unknown'}`);
    for (const line of item.diagnostics) console.error(line);
    if (inActions) console.log('::endgroup::');
    if (inActions) {
      const title = `${name} ${task}`.replace(/[\r\n]/g, ' ');
      const message = (item.diagnostics[0] ?? item.spawnError ?? `exit ${item.status ?? item.signal ?? 'unknown'}`).replace(/[\r\n]/g, ' ').slice(0, 400);
      console.log(`::error title=${title}::${message}`);
    }
  }
}

const pct = n => n == null ? 'N/A' : `${n.toFixed(2)}%`;
let table;
if (coverageTask) {
  table = [
    '| Component | Result | Lines | Branches | Functions | Seconds |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...results.map(r => `| ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${pct(r.coverage?.lines)} | ${pct(r.coverage?.branches)} | ${pct(r.coverage?.functions)} | ${r.seconds} |`),
  ].join('\n');
  console.log(`\n${table}`);
  const measured = results.filter(r => r.coverage);
  const avg = key => measured.length ? measured.reduce((s, r) => s + r.coverage[key], 0) / measured.length : null;
  console.log(`\nWorkspace component-average coverage (unweighted): lines ${pct(avg('lines'))}, branches ${pct(avg('branches'))}, functions ${pct(avg('functions'))}; ${measured.length}/${results.length} components reported.`);
} else {
  table = [
    '| Component | Result | Seconds |',
    '| --- | --- | ---: |',
    ...results.map(r => `| ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.seconds} |`),
  ].join('\n');
  console.log(`\n${table}`);
}

const failed = results.filter(r => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length}/${results.length} component checks failed for "${task}".`);
  console.error(`Failed components: ${failed.map(r => r.name).join(', ')}`);
  for (const r of failed) {
    console.error(`\n--- ${r.name}: npm run ${task} (cwd: ${r.name}/) ---`);
    if (r.spawnError) console.error(`Spawn error: ${r.spawnError}`);
    console.error(`Process exited with code ${r.status ?? 'unknown'}${r.signal ? ` signal ${r.signal}` : ''}`);
    for (const line of r.diagnostics) console.error(line);
  }
  console.error(`\nRe-run one component: npm run ${task} --workspace @pymath/${failed[0].name}`);
  console.error(`Or: npm run ${task} -w ${failed[0].name}`);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  let summary = `### npm run ${task}\n\n${table}\n`;
  if (coverageTask) {
    const measured = results.filter(r => r.coverage);
    const avg = key => measured.length ? measured.reduce((s, r) => s + r.coverage[key], 0) / measured.length : null;
    summary += `\nWorkspace component-average coverage: lines ${pct(avg('lines'))}, branches ${pct(avg('branches'))}, functions ${pct(avg('functions'))}.\n`;
  }
  for (const r of failed) summary += `\n#### ${r.name}: FAIL\n\nCommand: \`${r.command}\`\n\n\`\`\`text\n${r.spawnError ?? r.diagnostics.join('\n')}\n\`\`\`\n`;
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
}
process.exit(failed.length ? 1 : 0);
