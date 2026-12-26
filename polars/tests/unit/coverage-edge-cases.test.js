import test from 'node:test';
import assert from 'node:assert/strict';
import { Expr, col, lit, when, lazy, fromRecords, readCsv, polars } from '../../src/polars.js';

const value = (expr, row = { x: 4, name: 'AbC' }, index = 0, rows = [row]) => expr._fn(row, index, rows);

test('expression arithmetic, comparisons, casts and boolean operators', () => {
  const x = col('x'), row = { x: 4, name: 'AbC' };
  assert.equal(value(x.alias('renamed'), { x: 4 }), 4);
  assert.equal(value(x.add(2)), 6);
  assert.equal(value(x.sub(2)), 2);
  assert.equal(value(x.mul(2)), 8);
  assert.equal(value(x.div(2)), 2);
  assert.equal(value(x.eq(4)), true);
  assert.equal(value(x.neq(4)), false);
  assert.equal(value(x.gt(3)), true);
  assert.equal(value(x.ge(4)), true);
  assert.equal(value(x.lt(5)), true);
  assert.equal(value(x.le(4)), true);
  assert.equal(value(x.and(true)), true);
  assert.equal(value(x.or(false)), true);
  assert.equal(value(x.not()), false);
  assert.equal(value(x.cast('string')), '4');
  assert.equal(value(x.cast('boolean')), true);
  assert.equal(value(x.cast('int')), 4);
  assert.equal(value(x.cast('float')), 4);
  assert.equal(value(col('missing').isNull(), row), true);
  assert.equal(value(x.isNotNull(), row), true);
  assert.equal(value(when(x.gt(2)).then('yes').otherwise('no'), row), 'yes');
  assert.equal(value(lit(9)), 9);
  assert.ok(new Expr(() => 1) instanceof Expr);
});

test('expression null, numeric, string and membership helpers', () => {
  const x = col('x'), name = col('name');
  assert.equal(value(x.fillNull(7), { x: null }), 7);
  assert.equal(value(x.fillNull(7), { x: 0 }), 0);
  assert.equal(value(x.fillNan(8), { x: NaN }), 8);
  assert.equal(value(x.fillNan(8), { x: 2 }), 2);
  assert.equal(value(x.isBetween(1, 3), { x: 2 }), true);
  assert.equal(value(x.isBetween(1, 3, { closed: 'neither' }), { x: 1 }), false);
  assert.equal(value(x.isBetween(1, 3, { closed: 'left' }), { x: 1 }), true);
  assert.equal(value(x.isBetween(1, 3, { closed: 'right' }), { x: 3 }), true);
  assert.equal(value(x.strLen(), { x: 'abcd' }), 4);
  assert.equal(value(x.strContains('bc'), { x: 'abcd' }), true);
  assert.equal(value(x.strStartsWith('ab'), { x: 'abcd' }), true);
  assert.equal(value(x.strEndsWith('cd'), { x: 'abcd' }), true);
  assert.equal(value(x.strToLower(), { x: 'AbC' }), 'abc');
  assert.equal(value(x.strToUpper(), { x: 'AbC' }), 'ABC');
  assert.deepEqual(value(x.strSplit(','), { x: 'a,b' }), ['a', 'b']);
  assert.equal(value(x.abs(), { x: -3 }), 3);
  assert.equal(value(x.abs(), { x: Infinity }), null);
  assert.equal(value(x.isIn([1, 2]), { x: 2 }), true);
  assert.equal(value(x.between(1, 3), { x: 2 }), true);
  assert.equal(value(x.round(1), { x: 1.26 }), 1.3);
  assert.equal(value(x.floor(), { x: 1.8 }), 1);
  assert.equal(value(x.ceil(), { x: 1.2 }), 2);
  assert.equal(value(x.lower(), { x: 'ABC' }), 'abc');
  assert.equal(value(x.upper(), { x: 'abc' }), 'ABC');
  assert.equal(value(x.contains('b'), { x: 'abc' }), true);
  assert.equal(value(x.isFinite(), { x: Infinity }), false);
  assert.equal(value(x.sqrt(), { x: 9 }), 3);
  assert.equal(value(x.log(), { x: 1 }), 0);
  assert.equal(value(x.exp(), { x: 0 }), 1);
  assert.equal(value(x.pow(3), { x: 2 }), 8);
  assert.equal(value(x.clip(0, 5), { x: 8 }), 5);
  assert.equal(value(x.startsWith('a'), { x: 'abc' }), true);
  assert.equal(value(x.endsWith('c'), { x: 'abc' }), true);
  assert.equal(value(x.replace('b', 'X'), { x: 'abc' }), 'aXc');
  assert.equal(value(x.length(), { x: 'abcd' }), 4);
  assert.equal(value(x.isNan(), { x: NaN }), true);
  assert.equal(value(name.strSlice(1, 2), { name: 'abcdef' }), 'bc');
  assert.equal(value(name.strSlice(2), { name: 'abcdef' }), 'cdef');
  assert.equal(value(name.strReplaceAll('-', '_'), { name: 'a-b-a' }), 'a_b_a');
});

test('window expressions handle row boundaries and nulls', () => {
  const rows = [{ x: 1 }, { x: null }, { x: 3 }, { x: NaN }, { x: 5 }];
  const x = col('x');
  assert.equal(value(x.shift(), rows[0], 0, rows), null);
  assert.equal(value(x.shift(-1), rows[0], 0, rows), null);
  assert.equal(value(x.forwardFill(), rows[3], 3, rows), 3);
  assert.equal(value(x.backwardFill(), rows[1], 1, rows), 3);
  assert.equal(value(x.rollingMean(2), rows[2], 2, rows), 1.5);
  assert.equal(value(x.rollingMean(2), rows[0], 0, rows), 1);
  assert.equal(value(x.lag(), rows[0], 0, rows), null);
  assert.equal(value(x.lag(), rows[2], 2, rows), null);
  assert.equal(value(x.diff(), rows[0], 0, rows), null);
  assert.equal(value(x.diff(), rows[2], 2, rows), 3);
  assert.equal(value(x.cumsum(), rows[2], 2, rows), 4);
  assert.equal(value(x.isUnique(), rows[0], 0, rows), true);
  assert.equal(value(x.isDuplicated(), rows[0], 0, [{x:1},{x:1}]), true);
  assert.equal(x.nUnique()._fn([{x:1},{x:2},{x:1}]), 2);
});

test('aggregates cover empty, singleton, sorted and repeated inputs', () => {
  const rows = [{x:1},{x:2},{x:2},{x:5}], x = col('x');
  assert.equal(x.sum()._fn(rows), 10);
  assert.equal(x.mean()._fn(rows), 2.5);
  assert.equal(x.min()._fn(rows), 1);
  assert.equal(x.max()._fn(rows), 5);
  assert.equal(x.count()._fn(rows), 4);
  assert.ok(x.std()._fn(rows) > 0);
  assert.ok(x.var()._fn(rows) > 0);
  assert.equal(x.median()._fn(rows), 2);
  assert.equal(x.quantile(0.25)._fn(rows), 1.75);
  assert.equal(x.mode()._fn(rows), 2);
  assert.ok(Number.isNaN(x.sum()._fn([])));
  assert.equal(x.count()._fn([]), 0);
  assert.equal(x.std()._fn([{x:4}]), 0);
  assert.equal(x.nUnique()._fn(null), 1);
  assert.equal(value(x.isUnique(), {x:1}), true);
  assert.equal(value(x.isDuplicated(), {x:1}), false);
});

test('lazy plans, joins, grouping, CSV and public aliases', async () => {
  const source = [{g:'a',x:1},{g:'a',x:3},{g:'b',x:5}];
  const frame = lazy(source)
    .withColumn('twice', col('x').mul(2))
    .filter(col('x').gt(1))
    .sort('x', {descending:true})
    .withRowCount('row')
    .collect();
  assert.deepEqual(frame.get('x').toArray(), [5,3]);
  assert.deepEqual(frame.get('twice').toArray(), [10,6]);
  assert.equal((await lazy(source).collectAsync()).length, 3);
  assert.match(lazy(source).select('x').explain(), /SCAN/);
  assert.throws(() => lazy(source).filter(42), /filter expects/);
  assert.throws(() => lazy(source).limit(-1), /non-negative/);
  const grouped = lazy(source).groupBy('g').sum().collect();
  assert.equal(grouped.length, 2);
  const joined = lazy([{id:1,a:2}]).join([{id:1,b:3}], {on:'id'}).collect();
  assert.equal(joined.length, 1);
  const csv = readCsv('a,b\n1,2\n3,4');
  assert.equal(csv.length, 2);
  assert.equal(fromRecords(source).length, 3);
  assert.ok(polars.Expr === Expr);
});
