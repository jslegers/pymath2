import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const pkgRoot = fileURLToPath(new URL('../..', import.meta.url));
const srcRoot = path.join(pkgRoot, 'src');

async function loadAnalyzer() {
  // Prefer package-local copy, then monorepo scripts/
  const candidates = [
    path.join(pkgRoot, 'scripts', 'check-dead-code.mjs'),
    path.join(pkgRoot, '..', 'scripts', 'check-dead-code.mjs'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return import(pathToFileURL(c).href);
    }
  }
  throw new Error('check-dead-code.mjs not found');
}

test('dead-code: report unused private members in src/', async (t) => {
  if (!fs.existsSync(srcRoot)) {
    t.skip('no src/ directory');
    return;
  }
  const { analyzeDirectory } = await loadAnalyzer();
  // analyzeDirectory uses script's root when imported — pass via analyzeFile walk locally
  const findings = [];
  const { analyzeFile } = await loadAnalyzer();

  function walk(dir, out = []) {
    for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, name.name);
      if (name.isDirectory()) {
        if (['node_modules', 'pkg', 'hy'].includes(name.name)) continue;
        if (p.includes(`${path.sep}parquet${path.sep}hy`)) continue;
        walk(p, out);
      } else if (/\.m?js$/.test(name.name)) out.push(p);
    }
    return out;
  }

  for (const file of walk(srcRoot)) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(pkgRoot, file);
    findings.push(...analyzeFile(rel, source));
  }

  const mode = (process.env.PYMATH_DEAD_CODE || 'warn').toLowerCase();
  if (!findings.length) {
    assert.ok(true);
    return;
  }

  const report = findings
    .map((f) => `  ${f.file}:${f.line}: ${f.message}`)
    .join('\n');

  if (mode === 'off') {
    t.diagnostic(`dead-code off; ${findings.length} finding(s) suppressed\n${report}`);
    return;
  }

  if (mode === 'error' || process.env.PYMATH_DEAD_CODE_FAIL === '1') {
    assert.fail(
      `dead-code: ${findings.length} unused private member(s)\n${report}\n` +
        'Remove the dead code or mark with `// dead-code: allow`',
    );
  }

  // warn mode: log but do not fail
  console.warn(`dead-code: ${findings.length} warning(s)\n${report}`);
  console.warn('  (set PYMATH_DEAD_CODE=error to fail the test)');
  assert.ok(true);
});
