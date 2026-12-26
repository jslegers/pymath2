/**
 * Lightweight dead-code detector for JS sources (no external deps).
 *
 * Detects:
 *   - Private class fields/methods: #name defined but never referenced
 *   - Underscore "private" methods: _name(...) { defined but never called as this._name / obj._name
 *   - Constructor this._prop assignments never read
 *
 * Usage:
 *   node scripts/check-dead-code.mjs [--dir path] [--fail] [--json]
 *
 * Env:
 *   PYMATH_DEAD_CODE=off|warn|error   (default: warn; error fails the process)
 *   PYMATH_DEAD_CODE_FAIL=1           same as --fail / error mode
 *
 * Suppress a finding with a comment on the same or previous line:
 *   // dead-code: allow
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const dirFlag = args.indexOf('--dir');
const root = path.resolve(
  dirFlag >= 0 ? args[dirFlag + 1] : path.dirname(fileURLToPath(import.meta.url)) + '/..',
);
const srcRoot = fs.existsSync(path.join(root, 'src'))
  ? path.join(root, 'src')
  : root;
const wantJson = args.includes('--json');
const modeEnv = (process.env.PYMATH_DEAD_CODE || '').toLowerCase();
const fail =
  args.includes('--fail') ||
  process.env.PYMATH_DEAD_CODE_FAIL === '1' ||
  modeEnv === 'error';
const off = modeEnv === 'off';

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === 'node_modules' || name.name === 'pkg' || name.name === 'hy') continue;
      // skip vendored trees
      if (name.name === 'hy' || p.includes(`${path.sep}parquet${path.sep}hy`)) continue;
      walk(p, out);
    } else if (/\.m?js$/.test(name.name)) {
      out.push(p);
    }
  }
  return out;
}

function lineOf(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function isAllowed(text, index) {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1;
  const prevStart = text.lastIndexOf('\n', lineStart - 2) + 1;
  const line = text.slice(lineStart, text.indexOf('\n', index));
  const prev = text.slice(prevStart, lineStart);
  return /dead-code:\s*allow/i.test(line) || /dead-code:\s*allow/i.test(prev);
}

/**
 * @returns {{ file: string, line: number, name: string, kind: string, message: string }[]}
 */
export function analyzeFile(filePath, source) {
  const findings = [];
  const rel = filePath;

  // --- #private fields and methods ---
  const hashDefs = new Map(); // name -> { index, kind }
  for (const m of source.matchAll(/(?:(?:async|get|set)\s+)?#([A-Za-z_][\w]*)\s*(?:=\s|[\(;])/g)) {
    const name = m[1];
    if (isAllowed(source, m.index)) continue;
    hashDefs.set(name, {
      index: m.index,
      kind: m[0].includes('(') || /(?:async|get|set)\s+#/.test(m[0]) ? 'private-method' : 'private-field',
    });
  }
  for (const [name, meta] of hashDefs) {
    // references: #name or this.#name (definition counts as 1)
    const re = new RegExp(`#${name}\\b`, 'g');
    let count = 0;
    for (const _ of source.matchAll(re)) count++;
    if (count <= 1) {
      findings.push({
        file: rel,
        line: lineOf(source, meta.index),
        name: `#${name}`,
        kind: meta.kind,
        message: `unused private ${meta.kind === 'private-method' ? 'method' : 'field'} #${name}`,
      });
    }
  }

  // --- underscore methods defined as class/object methods (not calls) ---
  // Match only definition-like forms: start of line / after { ; } or "function"
  const underMethods = new Map();
  for (const m of source.matchAll(/(?:^|[;{}])\s*(?:async\s+|get\s+|set\s+)?(_[A-Za-z][\w]*)\s*\(/gm)) {
    if (isAllowed(source, m.index)) continue;
    const name = m[1];
    // skip if this looks like a call: previous non-ws is . or ?
    const prev = source.slice(Math.max(0, m.index - 3), m.index);
    if (/\.|\?/.test(prev)) continue;
    if (!underMethods.has(name)) underMethods.set(name, m.index + m[0].indexOf(name));
  }
  for (const [name, index] of underMethods) {
    // counts this._name( / ._name( / _name( 
    const re = new RegExp(`(?:this\\.)?${name}\\s*\\(`, 'g');
    let count = 0;
    for (const _ of source.matchAll(re)) count++;
    if (count <= 1) {
      findings.push({
        file: rel,
        line: lineOf(source, index),
        name,
        kind: 'underscore-method',
        message: `unused private method ${name}() — never called`,
      });
    }
  }

  // --- this._prop = in constructor-like assignments, never read ---
  const assigned = new Map(); // prop -> index
  for (const m of source.matchAll(/this\.(_[A-Za-z][\w]*)\s*=/g)) {
    if (isAllowed(source, m.index)) continue;
    const prop = m[1];
    if (!assigned.has(prop)) assigned.set(prop, m.index);
  }
  for (const [prop, index] of assigned) {
    // reads: this._prop not followed by =
    const re = new RegExp(`this\\.${prop}\\b`, 'g');
    let reads = 0;
    let writes = 0;
    for (const hit of source.matchAll(re)) {
      const after = source.slice(hit.index + hit[0].length).match(/^\s*=/);
      if (after) writes++;
      else reads++;
    }
    if (reads === 0 && writes >= 1) {
      findings.push({
        file: rel,
        line: lineOf(source, index),
        name: prop,
        kind: 'unused-property',
        message: `private property this.${prop} is written but never read`,
      });
    }
  }

  return findings;
}

export function analyzeDirectory(directory) {
  const files = walk(directory);
  const all = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file) || file;
    for (const f of analyzeFile(rel, source)) all.push(f);
  }
  return all;
}

function main() {
  if (off) {
    console.log('dead-code: off');
    return;
  }
  const target = fs.existsSync(srcRoot) ? srcRoot : root;
  const findings = analyzeDirectory(target);

  if (wantJson) {
    console.log(JSON.stringify({ root, findings }, null, 2));
  } else if (!findings.length) {
    console.log(`dead-code: clean (${path.relative(process.cwd(), target) || '.'})`);
  } else {
    const label = fail ? 'error' : 'warning';
    console.error(`dead-code: ${findings.length} ${label}(s) in ${path.relative(process.cwd(), target) || '.'}`);
    for (const f of findings) {
      console.error(`  ${label}: ${f.file}:${f.line}: ${f.message}`);
    }
    if (!fail) {
      console.error('  (set PYMATH_DEAD_CODE=error or --fail to fail the process)');
    }
  }

  if (findings.length && fail) process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
