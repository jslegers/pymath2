/**
 * Extra coverage for Expr / LazyFrame / initPolars public API.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  col, lit, when, lazy, fromRecords, readCsv, readCSV, concatFrames, join,
  initPolars, getPolarsBackend, polars, Expr, LazyFrame,
} from '../../src/index.js';
import * as polarsMod from '../../src/polars.js';

test('index re-exports and initPolars', async () => {
  assert.equal(typeof col, 'function');
  assert.equal(polarsMod.default, polarsMod.polars);
  assert.equal(await initPolars('js'), 'js');
  assert.equal(getPolarsBackend(), 'js');
  await initPolars('auto');
});

test('Expr surface methods', () => {
  const x = col('x');
  const row = { x: 4, s: 'AbC', n: null };
  const ev = (e, r = row, i = 0, rows = [row]) => e._fn(r, i, rows);
  assert.equal(ev(x.add(1)), 5);
  assert.equal(ev(x.sub(1)), 3);
  assert.equal(ev(x.mul(2)), 8);
  assert.equal(ev(x.div(2)), 2);
  assert.equal(ev(x.eq(4)), true);
  assert.equal(ev(x.neq(0)), true);
  assert.equal(ev(x.gt(3)), true);
  assert.equal(ev(x.ge(4)), true);
  assert.equal(ev(x.lt(5)), true);
  assert.equal(ev(x.le(4)), true);
  assert.equal(ev(x.and(lit(true))), true);
  assert.equal(ev(x.or(lit(false))), true);
  assert.equal(ev(x.not()), false);
  assert.equal(ev(col('n').isNull()), true);
  assert.equal(ev(x.isNotNull()), true);
  assert.equal(x.alias('y')._name, 'y');
  assert.equal(ev(x.cast('string')), '4');
  assert.equal(ev(x.cast('int'), { x: 4.9 }), 4);
  assert.equal(ev(x.cast('boolean')), true);
  assert.equal(ev(x.cast('float'), { x: '3' }), 3);
  assert.equal(ev(col('s').lower()), 'abc');
  assert.equal(ev(col('s').upper()), 'ABC');
});

test('aggregates empty and populated', async () => {
  await initPolars('js');
  const rows = [{ x: 1 }, { x: 2 }, { x: 3 }, { x: null }];
  assert.equal(col('x').sum()._fn(rows), 6);
  assert.equal(col('x').mean()._fn(rows), 2);
  assert.equal(col('x').min()._fn(rows), 1);
  assert.equal(col('x').max()._fn(rows), 3);
  assert.equal(col('x').count()._fn(rows), 3);
  assert.ok(Number.isFinite(col('x').std()._fn(rows)));
  assert.ok(Number.isFinite(col('x').var()._fn(rows)));
  assert.equal(col('x').median()._fn(rows), 2);
  assert.equal(col('x').quantile(0)._fn(rows), 1);
  assert.equal(col('x').quantile(1)._fn(rows), 3);
  assert.equal(col('x').mode()._fn([{ x: 1 }, { x: 2 }, { x: 1 }]), 1);
  assert.ok(Number.isNaN(col('x').sum()._fn([])));
  assert.ok(Number.isNaN(col('x').mean()._fn([])));
});

test('LazyFrame ops', () => {
  const df = fromRecords([{ a: 1, b: 10 }, { a: 2, b: 20 }, { a: 3, b: 30 }]);
  const out = lazy(df).filter(col('a').gt(1)).select(col('a'), col('b').alias('bb')).collect();
  assert.ok(out);
  assert.ok(String(lazy(df).explain()).includes('SCAN'));
  // group-by helpers
  const g = lazy(df).groupBy('a');
  assert.ok(g.agg({ b: 'sum' }));
  assert.ok(g.sum());
  assert.ok(g.mean());
});

test('when/then/otherwise', () => {
  const e = when(col('a').gt(1)).then(lit('yes')).otherwise(lit('no'));
  assert.equal(e._fn({ a: 2 }, 0), 'yes');
  assert.equal(e._fn({ a: 0 }, 0), 'no');
});

test('exports aliases', () => {
  assert.equal(readCsv, readCSV);
  assert.equal(typeof concatFrames, 'function');
  assert.equal(typeof join, 'function');
  assert.equal(typeof LazyFrame, 'function');
  assert.equal(typeof Expr, 'function');
  assert.equal(typeof polars.DataFrame, 'function');
  assert.equal(typeof polars.mergeAsOf, 'function');
});
