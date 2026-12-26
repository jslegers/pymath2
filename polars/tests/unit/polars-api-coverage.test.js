/**
 * Extra coverage for Expr / LazyFrame / initPolars public API.
 * Skips gracefully if @pymath/pandas is not resolvable in isolation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

let mod = null;
try {
  mod = await import('../../src/polars.js');
} catch (err) {
  // Isolation without workspace install
  test('polars API coverage skipped (pandas not resolvable)', () => {
    assert.ok(String(err.message).includes('pandas') || err.code === 'ERR_MODULE_NOT_FOUND');
  });
}

if (mod) {
  const {
    col, lit, when, lazy, fromRecords, readCsv, readCSV, concatFrames, join,
    initPolars, getPolarsBackend, polars, Expr, LazyFrame,
  } = mod;

  test('initPolars and getPolarsBackend', async () => {
    const name = await initPolars('js');
    assert.equal(name, 'js');
    assert.equal(getPolarsBackend(), 'js');
    await initPolars('auto');
    assert.ok(getPolarsBackend());
  });

  test('polars namespace mirrors nodejs-polars pl shape', () => {
    assert.equal(typeof polars.col, 'function');
    assert.equal(typeof polars.lazy, 'function');
    assert.equal(typeof polars.initPolars, 'function');
    assert.equal(typeof polars.DataFrame, 'function');
    assert.equal(polars.Expr, Expr);
  });

  test('Expr arithmetic, comparison, and string ops', () => {
    const x = col('x');
    const row = { x: 4, s: 'AbC' };
    const evalE = (e, r = row, i = 0, rows = [row]) => e._fn(r, i, rows);
    assert.equal(evalE(x.add(1)), 5);
    assert.equal(evalE(x.sub(1)), 3);
    assert.equal(evalE(x.mul(2)), 8);
    assert.equal(evalE(x.div(2)), 2);
    assert.equal(evalE(x.eq(4)), true);
    assert.equal(evalE(x.neq(0)), true);
    assert.equal(evalE(x.gt(3)), true);
    assert.equal(evalE(x.ge(4)), true);
    assert.equal(evalE(x.lt(5)), true);
    assert.equal(evalE(x.le(4)), true);
    assert.equal(evalE(x.and(lit(true))), true);
    assert.equal(evalE(x.or(lit(false))), true);
    assert.equal(evalE(x.not()), false);
    assert.equal(evalE(col('missing').isNull(), {}), true);
    assert.equal(evalE(x.isNotNull()), true);
    assert.equal(evalE(x.alias('y')._name === 'y' ? lit(1) : lit(0)), 1);
    assert.equal(evalE(x.cast('string')), '4');
    assert.equal(evalE(x.cast('int'), { x: 4.9 }), 4);
    assert.equal(evalE(x.cast('boolean')), true);
    assert.equal(evalE(col('s').lower()), 'abc');
    assert.equal(evalE(col('s').upper()), 'ABC');
  });

  test('aggregates use selected backend', async () => {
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
    assert.equal(col('x').mode()._fn([{ x: 1 }, { x: 2 }, { x: 1 }]), 1);
    assert.ok(Number.isNaN(col('x').sum()._fn([])));
  });

  test('LazyFrame select filter collect explain', () => {
    const df = fromRecords([{ a: 1, b: 10 }, { a: 2, b: 20 }, { a: 3, b: 30 }]);
    const out = lazy(df).filter(col('a').gt(1)).select(col('a'), col('b').alias('bb')).collect();
    assert.ok(out);
    assert.ok(typeof lazy(df).explain() === 'string');
  });

  test('when/then/otherwise and lit', () => {
    const e = when(col('a').gt(1)).then(lit('yes')).otherwise(lit('no'));
    assert.equal(e._fn({ a: 2 }, 0), 'yes');
    assert.equal(e._fn({ a: 0 }, 0), 'no');
  });

  test('readCsv aliases and concatFrames/join exports exist', () => {
    assert.equal(readCsv, readCSV);
    assert.equal(typeof concatFrames, 'function');
    assert.equal(typeof join, 'function');
    assert.equal(typeof LazyFrame, 'function');
  });
}
