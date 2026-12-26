#!/usr/bin/env node
/**
 * SQLite performance regression benchmarks for @pymath/io.
 *
 * Usage:
 *   node benchmarks/sqlite-bench.mjs                 # run and print report
 *   node benchmarks/sqlite-bench.mjs --json          # machine-readable
 *   node benchmarks/sqlite-bench.mjs --update-baseline
 *   node benchmarks/sqlite-bench.mjs --check          # fail on regression
 *
 * Thresholds (env overrides):
 *   PYMATH_SQLITE_WARN_RATIO   default 1.5   (warn if slower than baseline)
 *   PYMATH_SQLITE_FAIL_RATIO   default 2.5   (fail if slower than baseline)
 */

import { createSQLiteDatabase, isNativeSQLiteAvailable, openSQLiteDatabase } from '../src/sqlite.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASELINE_PATH = join(__dirname, 'sqlite-baseline.json');

const WARN_RATIO = Number(process.env.PYMATH_SQLITE_WARN_RATIO ?? 1.5);
const FAIL_RATIO = Number(process.env.PYMATH_SQLITE_FAIL_RATIO ?? 2.5);

const args = new Set(process.argv.slice(2));
const asJson = args.has('--json');
const updateBaseline = args.has('--update-baseline');
const check = args.has('--check') || process.env.CI === 'true';

function hrtimeMs() {
  return Number(process.hrtime.bigint()) / 1e6;
}

async function time(label, iterations, fn) {
  await fn();
  const start = hrtimeMs();
  for (let i = 0; i < iterations; i++) await fn();
  const elapsed = hrtimeMs() - start;
  return { label, iterations, ms: elapsed, perOpMs: elapsed / iterations };
}

async function suite(backend) {
  const results = [];

  results.push(await time(`${backend}:create+close`, 100, async () => {
    const db = await createSQLiteDatabase({ backend });
    db.close();
  }));

  results.push(await time(`${backend}:ddl+insert100`, 40, async () => {
    const db = await createSQLiteDatabase({ backend });
    try {
      db.run('CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, value REAL)');
      const stmt = db.prepare('INSERT INTO items (name, value) VALUES (?, ?)');
      for (let i = 0; i < 100; i++) stmt.run([`row-${i}`, i * 1.5]);
      stmt.free();
    } finally {
      db.close();
    }
  }));

  results.push(await time(`${backend}:select-star`, 50, async () => {
    const db = await createSQLiteDatabase({ backend });
    try {
      db.run('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)');
      for (let i = 0; i < 50; i++) db.run('INSERT INTO t VALUES (?, ?)', [i, `v${i}`]);
      db.exec('SELECT * FROM t');
    } finally {
      db.close();
    }
  }));

  results.push(await time(`${backend}:export-roundtrip`, 25, async () => {
    const db = await createSQLiteDatabase({ backend });
    let bytes;
    try {
      db.run('CREATE TABLE t (k TEXT PRIMARY KEY, v TEXT)');
      db.run('INSERT INTO t VALUES (?, ?)', ['a', 'b']);
      bytes = db.export();
    } finally {
      db.close();
    }
    const opened = await openSQLiteDatabase(bytes, { backend });
    opened.close();
  }));

  return results;
}

async function main() {
  const backends = ['compat'];
  if (await isNativeSQLiteAvailable()) backends.unshift('native');

  const all = [];
  for (const b of backends) all.push(...await suite(b));

  const report = {
    generatedAt: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    warnRatio: WARN_RATIO,
    failRatio: FAIL_RATIO,
    results: all,
  };

  if (updateBaseline) {
    writeFileSync(BASELINE_PATH, JSON.stringify(report, null, 2) + '\n');
    console.log(`Wrote baseline to ${BASELINE_PATH}`);
    return;
  }

  let baseline = null;
  if (existsSync(BASELINE_PATH)) {
    baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  }

  const comparisons = [];
  let warnings = 0;
  let failures = 0;

  if (baseline) {
    const byLabel = Object.fromEntries((baseline.results || []).map(r => [r.label, r]));
    for (const r of all) {
      const base = byLabel[r.label];
      if (!base || !base.perOpMs) continue;
      const ratio = r.perOpMs / base.perOpMs;
      const status = ratio >= FAIL_RATIO ? 'fail' : ratio >= WARN_RATIO ? 'warn' : 'ok';
      if (status === 'warn') warnings++;
      if (status === 'fail') failures++;
      comparisons.push({
        label: r.label,
        currentMs: r.perOpMs,
        baselineMs: base.perOpMs,
        ratio: Number(ratio.toFixed(3)),
        status,
      });
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ ...report, comparisons, warnings, failures }, null, 2));
  } else {
    console.log('SQLite performance benchmarks (@pymath/io)\n');
    for (const r of all) {
      console.log(`  ${r.label.padEnd(32)} ${r.perOpMs.toFixed(3)} ms/op  (${r.iterations} iters, ${r.ms.toFixed(1)} ms total)`);
    }
    if (comparisons.length) {
      console.log('\nRegression vs baseline:');
      for (const c of comparisons) {
        console.log(`  ${c.label.padEnd(32)} x${c.ratio.toFixed(2)}  [${c.status}]`);
      }
      console.log(`\nThresholds: warn >= ${WARN_RATIO}x, fail >= ${FAIL_RATIO}x`);
    } else {
      console.log('\nNo baseline found. Run with --update-baseline to record one.');
    }
  }

  if (check && failures > 0) {
    console.error(`\n${failures} performance regression(s) exceeded fail threshold (${FAIL_RATIO}x).`);
    process.exit(1);
  }
  if (check && warnings > 0) {
    console.warn(`\n${warnings} performance warning(s) exceeded warn threshold (${WARN_RATIO}x).`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
