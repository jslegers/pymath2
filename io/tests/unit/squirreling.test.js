import test from 'node:test';
import assert from 'node:assert/strict';
import { toSquirrelingTables, executeSquirreling, collectSquirreling } from '../../src/squirreling.js';

test('converts DataFrames, row arrays, and records wrappers to tables', () => {
  const df = { toRecords: () => [{ id: 1 }, { id: 2 }] };
  assert.deepEqual(toSquirrelingTables({ df, rows: [{ id: 3 }], wrapped: { records: [{ id: 4 }] } }),
    { df: [{ id: 1 }, { id: 2 }], rows: [{ id: 3 }], wrapped: [{ id: 4 }] });
});

test('rejects malformed tables and row values', () => {
  assert.throws(() => toSquirrelingTables([]), TypeError);
  assert.throws(() => toSquirrelingTables({ bad: 42 }), /Unsupported table/);
  assert.throws(() => toSquirrelingTables({ bad: [null] }), /row objects/);
});

test('passes query, tables, and optional UDFs to executeSql', () => {
  const udf = { DOUBLE: { apply: x => x * 2 } };
  const expected = { columns: ['x'], rows: () => (async function* () {})() };
  let received;
  assert.equal(executeSquirreling(input => (received = input, expected), {
    tables: { t: [{ x: 1 }] }, query: 'SELECT x FROM t', functions: udf,
  }), expected);
  assert.deepEqual(received, { tables: { t: [{ x: 1 }] }, query: 'SELECT x FROM t', functions: udf });
  assert.throws(() => executeSquirreling(null, { tables: {}, query: 'SELECT 1' }), /executeSql/);
  assert.throws(() => executeSquirreling(() => {}, { tables: {}, query: ' ' }), /query/);
});

test('collects lazy async cells into records and reports missing cells', async () => {
  const results = {
    columns: ['id', 'label'],
    async *rows() {
      yield { cells: { id: async () => 7, label: async () => 'ok' } };
    },
  };
  assert.deepEqual(await collectSquirreling(results), [{ id: 7, label: 'ok' }]);
  await assert.rejects(collectSquirreling({ columns: ['x'], async *rows() { yield { cells: {} }; } }), /missing cell/);
  await assert.rejects(collectSquirreling({}), /QueryResults/);
});
