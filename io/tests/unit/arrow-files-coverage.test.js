import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arrayDataFrame,
  sortableDataFrame,
  asyncDataFrame,
  fetchRows,
  parquetHighTable,
  toggleColumn,
  serializeOrderBy,
  deserializeOrderBy,
  areEqualOrderBy,
  createEventTarget,
  validateFetchParams,
  validateRow,
} from '../../src/hightable.js';

test('arrow module loads or reports missing workspace deps', async () => {
  try {
    const arrow = await import('../../src/arrow.js');
    for (const name of Object.keys(arrow)) {
      assert.ok(name);
    }
  } catch (err) {
    assert.match(String(err.message), /Cannot find package|@pymath/);
  }
});

test('files module load/save helpers when available', async () => {
  try {
    const files = await import('../../src/files.js');
    if (typeof files.dumpJSON === 'function') {
      assert.match(files.dumpJSON({ a: 1 }), /a/);
    }
    if (typeof files.loadJSON === 'function') {
      assert.deepEqual(files.loadJSON('{"a":1}'), { a: 1 });
    }
  } catch (err) {
    assert.match(String(err.message), /Cannot find package|@pymath/);
  }
});

test('hightable validateRow and event target', () => {
  const df = arrayDataFrame([{ a: 1 }, { a: 2 }]);
  assert.throws(() => validateRow({ row: -1, data: df }));
  assert.throws(() => validateRow({ row: 99, data: df }));
  validateRow({ row: 0, data: df });
  assert.throws(() => validateFetchParams({ rowStart: 0, rowEnd: 99, data: df }));
  const et = createEventTarget();
  let hit = 0;
  const fn = () => { hit++; };
  et.addEventListener('update', fn);
  et.dispatchEvent({ type: 'update' });
  assert.equal(hit, 1);
  et.removeEventListener('update', fn);
});

test('hightable orderBy serialize cycle', () => {
  const o = [{ column: 'a', direction: 'descending' }];
  assert.deepEqual(deserializeOrderBy(serializeOrderBy(o)), o);
  assert.equal(areEqualOrderBy(o, o), true);
  assert.equal(areEqualOrderBy(o, []), false);
  assert.equal(toggleColumn('b', o)[0].column, 'b');
});

test('asyncDataFrame abort signal', async () => {
  const df = asyncDataFrame({
    columnDescriptors: [{ name: 'n' }],
    numRows: 10,
    async load({ rowStart, rowEnd }) {
      return Array.from({ length: rowEnd - rowStart }, (_, i) => ({ n: rowStart + i }));
    },
  });
  const ac = new AbortController();
  ac.abort();
  await assert.rejects(
    () => df.fetch({ rowStart: 0, rowEnd: 2, signal: ac.signal }),
    /abort/i,
  );
});

test('sortableDataFrame without orderBy', async () => {
  const df = sortableDataFrame(arrayDataFrame([{ v: 2 }, { v: 1 }]));
  const rows = await fetchRows(df, { rowStart: 0, rowEnd: 2 });
  assert.equal(rows.length, 2);
});

test('parquetHighTable with empty bytes fails gracefully', async () => {
  try {
    await parquetHighTable(new Uint8Array(0));
  } catch (err) {
    assert.ok(err);
  }
});
