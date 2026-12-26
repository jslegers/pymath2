import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arrayDataFrame,
  sortableDataFrame,
  asyncDataFrame,
  fetchRows,
  toggleColumn,
  serializeOrderBy,
  deserializeOrderBy,
  areEqualOrderBy,
  hightable,
} from '../../src/hightable.js';

test('arrayDataFrame fetch viewport', async () => {
  const df = arrayDataFrame([
    { id: 1, name: 'a' },
    { id: 2, name: 'b' },
    { id: 3, name: 'c' },
  ]);
  assert.equal(df.numRows, 3);
  assert.deepEqual(df.columnDescriptors.map((c) => c.name), ['id', 'name']);
  assert.equal(df.getCell({ row: 1, column: 'name' }).value, 'b');
  assert.equal(df.getRowNumber({ row: 2 }).value, 2);

  const cells = await df.fetch({ rowStart: 1, rowEnd: 3, columns: ['name'] });
  assert.deepEqual(cells.name.map((x) => x.value), ['b', 'c']);
});

test('fetchRows materializes objects', async () => {
  const df = arrayDataFrame([{ x: 10 }, { x: 20 }]);
  const rows = await fetchRows(df, { rowStart: 0, rowEnd: 2 });
  assert.deepEqual(rows, [{ x: 10 }, { x: 20 }]);
});

test('sortableDataFrame orders rows', async () => {
  const base = arrayDataFrame([
    { v: 3 },
    { v: 1 },
    { v: 2 },
  ]);
  const df = sortableDataFrame(base);
  const rows = await fetchRows(df, {
    rowStart: 0,
    rowEnd: 3,
    orderBy: [{ column: 'v', direction: 'ascending' }],
  });
  assert.deepEqual(rows.map((r) => r.v), [1, 2, 3]);
});

test('asyncDataFrame loads windows', async () => {
  const df = asyncDataFrame({
    columnDescriptors: [{ name: 'n' }],
    numRows: 100,
    async load({ rowStart, rowEnd }) {
      return Array.from({ length: rowEnd - rowStart }, (_, i) => ({ n: rowStart + i }));
    },
  });
  const rows = await fetchRows(df, { rowStart: 10, rowEnd: 15 });
  assert.deepEqual(rows.map((r) => r.n), [10, 11, 12, 13, 14]);
});

test('orderBy helpers', () => {
  assert.deepEqual(toggleColumn('a', []), [{ column: 'a', direction: 'ascending' }]);
  assert.deepEqual(
    toggleColumn('a', [{ column: 'a', direction: 'ascending' }]),
    [{ column: 'a', direction: 'descending' }],
  );
  assert.deepEqual(toggleColumn('a', [{ column: 'a', direction: 'descending' }]), []);
  const s = serializeOrderBy([{ column: 'a', direction: 'ascending' }]);
  assert.deepEqual(deserializeOrderBy(s), [{ column: 'a', direction: 'ascending' }]);
  assert.equal(areEqualOrderBy([{ column: 'a', direction: 'ascending' }], [{ column: 'a', direction: 'ascending' }]), true);
});

test('validate fetch range', async () => {
  const df = arrayDataFrame([{ a: 1 }]);
  await assert.rejects(() => df.fetch({ rowStart: -1, rowEnd: 1 }), /Invalid row range/);
  await assert.rejects(() => df.fetch({ rowStart: 0, rowEnd: 1, columns: ['missing'] }), /Invalid column/);
});

test('hightable namespace', () => {
  assert.equal(typeof hightable.arrayDataFrame, 'function');
  assert.equal(typeof hightable.parquetHighTable, 'function');
});
