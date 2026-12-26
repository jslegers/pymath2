import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toSquirrelingTables,
  executeSquirreling,
  collectSquirreling,
  querySquirreling,
  streamSquirreling,
  dataSourceFromRecords,
  isAsyncDataSource,
  executeSql,
  collect,
  parseSql,
  planSql,
} from '../../src/squirreling.js';

test('converts DataFrames, row arrays, records wrappers, HighTable and column maps', () => {
  const df = { toRecords: () => [{ id: 1 }, { id: 2 }] };
  const tables = toSquirrelingTables({
    df,
    rows: [{ id: 3 }],
    wrapped: { records: [{ id: 4 }] },
    htRows: { rows: [{ id: 5 }] },
    htData: { data: [{ id: 6 }] },
    cols: {
      columns: ['id', 'name'],
      values: { id: [7], name: ['x'] },
    },
  });
  assert.deepEqual(tables.df, [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(tables.rows, [{ id: 3 }]);
  assert.deepEqual(tables.wrapped, [{ id: 4 }]);
  assert.deepEqual(tables.htRows, [{ id: 5 }]);
  assert.deepEqual(tables.htData, [{ id: 6 }]);
  assert.deepEqual(tables.cols, [{ id: 7, name: 'x' }]);
});

test('rejects malformed tables and row values', () => {
  assert.throws(() => toSquirrelingTables([]), TypeError);
  assert.throws(() => toSquirrelingTables({ bad: 42 }), /Unsupported table/);
  assert.throws(() => toSquirrelingTables({ bad: [null] }), /row objects/);
  assert.throws(() => toSquirrelingTables({ '': [{ a: 1 }] }), /non-empty/);
  assert.throws(() => toSquirrelingTables({ bad: { toRecords: () => 1 } }), /toRecords/);
});

test('isAsyncDataSource detects scan-capable sources', () => {
  assert.equal(isAsyncDataSource(null), false);
  assert.equal(isAsyncDataSource({ columns: ['a'] }), false);
  assert.equal(
    isAsyncDataSource({ columns: ['a'], scan() { return { rows: async function* () {}, appliedWhere: false, appliedLimitOffset: false }; } }),
    true,
  );
});

test('dataSourceFromRecords builds scannable source with limit/offset', async () => {
  const src = dataSourceFromRecords([
    { id: 1, name: 'a' },
    { id: 2, name: 'b' },
    { id: 3, name: 'c' },
  ]);
  assert.deepEqual(src.columns, ['id', 'name']);
  assert.equal(src.numRows, 3);
  const scan = src.scan({ columns: ['name'], offset: 1, limit: 1 });
  assert.equal(scan.appliedLimitOffset, true);
  const rows = [];
  for await (const row of scan.rows()) {
    rows.push(await row.cells.name());
  }
  assert.deepEqual(rows, ['b']);
  assert.throws(() => dataSourceFromRecords(null), TypeError);
  assert.throws(() => dataSourceFromRecords([1]), /row objects/);
});

test('passes query, tables, and optional UDFs to injected executeSql', () => {
  const udf = { DOUBLE: { apply: x => x * 2 } };
  const expected = { columns: ['x'], rows: () => (async function* () {})() };
  let received;
  assert.equal(
    executeSquirreling(input => ((received = input), expected), {
      tables: { t: [{ x: 1 }] },
      query: 'SELECT x FROM t',
      functions: udf,
    }),
    expected,
  );
  assert.deepEqual(received, {
    tables: { t: [{ x: 1 }] },
    query: 'SELECT x FROM t',
    functions: udf,
  });
  assert.throws(() => executeSquirreling(null), /expects options/);
  assert.throws(() => executeSquirreling({ tables: {}, query: ' ' }), /query/);
  assert.throws(() => executeSquirreling({ query: 'SELECT 1' }), /tables/);
});

test('bundled engine executes SQL end-to-end', async () => {
  const rows = await querySquirreling({
    tables: {
      users: [
        { id: 1, name: 'Ada', active: true },
        { id: 2, name: 'Grace', active: false },
        { id: 3, name: 'Alan', active: true },
      ],
    },
    query: 'SELECT name FROM users WHERE active = true ORDER BY name',
  });
  assert.deepEqual(rows, [{ name: 'Ada' }, { name: 'Alan' }]);
});

test('bundled engine supports aggregates and UDFs', async () => {
  const rows = await querySquirreling({
    tables: { t: [{ v: 1 }, { v: 2 }, { v: 3 }] },
    query: 'SELECT DOUBLE(SUM(v)) AS total FROM t',
    functions: {
      DOUBLE: { apply: x => Number(x) * 2, arguments: { min: 1, max: 1 } },
    },
  });
  assert.equal(rows.length, 1);
  assert.equal(Number(rows[0].total), 12);
});

test('executeSquirreling options form uses internal executeSql', async () => {
  const result = executeSquirreling({
    tables: { t: [{ a: 10 }, { a: 20 }] },
    query: 'SELECT a FROM t WHERE a >= 20',
  });
  assert.ok(Array.isArray(result.columns));
  const rows = await collectSquirreling(result);
  assert.deepEqual(rows, [{ a: 20 }]);
});

test('collects lazy async cells into records and reports missing cells', async () => {
  const results = {
    columns: ['id', 'label'],
    async *rows() {
      yield { cells: { id: async () => 7, label: async () => 'ok' } };
    },
  };
  // hyCollect may reject mock shapes; portable path still works
  assert.deepEqual(await collectSquirreling(results), [{ id: 7, label: 'ok' }]);
  await assert.rejects(
    collectSquirreling({
      columns: ['x'],
      async *rows() {
        yield { cells: {} };
      },
    }),
    /missing cell|QueryResults|collect/i,
  );
  await assert.rejects(collectSquirreling({}), /QueryResults/);
});

test('streamSquirreling yields batches', async () => {
  const result = executeSquirreling({
    tables: { t: [{ n: 1 }, { n: 2 }, { n: 3 }] },
    query: 'SELECT n FROM t ORDER BY n',
  });
  const batches = [];
  for await (const batch of streamSquirreling(result, { batchRows: 2 })) {
    batches.push(batch);
  }
  const flat = batches.flat();
  assert.deepEqual(
    flat.map(r => r.n),
    [1, 2, 3],
  );
  assert.throws(() => streamSquirreling({}), /QueryResults/);
});

test('AsyncDataSource tables are accepted by toSquirrelingTables', async () => {
  const source = dataSourceFromRecords([
    { id: 1, city: 'Paris' },
    { id: 2, city: 'Lyon' },
  ]);
  const tables = toSquirrelingTables({ cities: source });
  assert.equal(isAsyncDataSource(tables.cities), true);
  const rows = await querySquirreling({
    tables: { cities: source },
    query: "SELECT city FROM cities WHERE id = 2",
  });
  assert.deepEqual(rows, [{ city: 'Lyon' }]);
});

test('re-exports engine parse and plan entry points', () => {
  assert.equal(typeof executeSql, 'function');
  assert.equal(typeof collect, 'function');
  assert.equal(typeof parseSql, 'function');
  assert.equal(typeof planSql, 'function');
  const stmt = parseSql({ query: 'SELECT 1 AS x' });
  assert.ok(stmt);
});

test('AbortSignal aborts long scans via dataSourceFromRecords', async () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ i }));
  const source = dataSourceFromRecords(many);
  const ac = new AbortController();
  ac.abort(new Error('stop'));
  const scan = source.scan({ signal: ac.signal });
  await assert.rejects(async () => {
    for await (const _ of scan.rows()) {
      /* drain */
    }
  }, /stop|Abort/);
});
