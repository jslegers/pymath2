/** Reads pyarrow-written files (see ../fixtures/make-pyarrow-fixtures.py) and checks decoded values. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as hy from '../../src/parquet/hy/index.js';
import { parquetReadAsync, parquetReadColumn } from '../../src/parquet/hy/read.js';
import { asyncBufferFromBytes, createInternalParquetAdapter } from '../../src/parquet.js';

const open = (name) => asyncBufferFromBytes(readFileSync(new URL(`../fixtures/py-${name}.parquet`, import.meta.url)));
const range = (start, end) => Array.from({ length: end - start }, (_, i) => start + i);
const pad = (i) => `row-${String(i).padStart(3, '0')}`;
const ids = (rows) => rows.map((r) => Number(r.id));

for (const name of ['plain-v1', 'dict-v2']) {
  test(`${name}: every type decodes to the written values`, async () => {
    const rows = await hy.parquetReadObjects({ file: open(name) });
    assert.equal(rows.length, 200);
    for (const [i, r] of rows.entries()) {
      const when = Date.UTC(2024, 0, 1) + i * 1000;
      assert.equal(r.id, BigInt(i));
      assert.equal(r.small, i % 5 === 0 ? null : i - 100);
      assert.equal(r.score, i / 4);
      assert.equal(r.ratio, i / 2);
      assert.equal(r.name, pad(i));
      assert.equal(r.group, ['red', 'green', 'blue'][i % 3]);
      assert.equal(r.flag, i % 3 === 0);
      assert.equal(r.day.getTime(), Date.UTC(2024, 0, 1 + i));
      assert.equal(r.ms.getTime(), when);
      assert.equal(r.us.getTime(), when);
      assert.equal(r.ns.getTime(), when);
      assert.equal(r.price, (i - 100) / 100);
      assert.equal(r.money, i / 100);
      assert.equal(r.big, (i - 100) / 10);
      assert.equal(r.u32, 4294967295 - i);
      assert.equal(r.u64, 18446744073709551615n - BigInt(i));
      assert.equal(r.half, i);
      assert.deepEqual(r.tags, i % 7 === 0 ? null : range(0, i % 3).map((j) => `t${j}`));
      assert.deepEqual(r.point, i % 11 === 0 ? null : { x: i, y: -i });
      assert.deepEqual(r.attrs, { k: i });
    }
  });
}

test('delta, byte-stream-split and RLE encodings decode', async () => {
  const rows = await hy.parquetReadObjects({ file: open('encoded') });
  assert.deepEqual(ids(rows), range(0, 200));
  for (const [i, r] of rows.entries()) {
    assert.equal(r.small, i % 5 === 0 ? null : i - 100);
    assert.equal(r.score, i / 4);
    assert.equal(r.ratio, i / 2);
    assert.equal(r.name, pad(i));
    assert.equal(r.flag, i % 3 === 0);
  }
});

test('row ranges, projection, row index and array format', async () => {
  const file = open('dict-v2');
  const rows = await hy.parquetReadObjects({ file, columns: ['id'], rowStart: 45, rowEnd: 105, includeRowIndex: true });
  assert.deepEqual(ids(rows), range(45, 105));
  assert.equal(rows[0][hy.rowIndex], 45);

  let tuples;
  await hy.parquetRead({ file, columns: ['name', 'id'], rowEnd: 2, onComplete: (r) => { tuples = r; } });
  assert.deepEqual(tuples, [['row-000', 0n], ['row-001', 1n]]);

  const chunks = [];
  await hy.parquetRead({ file, columns: ['id'], onChunk: (c) => chunks.push(c) });
  assert.equal(chunks.reduce((n, c) => n + c.columnData.length, 0), 200);

  await hy.parquetRead({ file, columns: ['id'] }); // no callbacks: still resolves
  const column = await parquetReadColumn({ file, columns: ['group'] });
  assert.equal(column.length, 200);
  const metadata = await hy.parquetMetadataAsync(file);
  assert.equal(parquetReadAsync({ file, metadata }).length, 4);
});

test('read options are validated', async () => {
  const file = open('dict-v2');
  await assert.rejects(hy.parquetReadObjects({ file, columns: ['nope'] }), /column not found/);
  await assert.rejects(hy.parquetReadObjects({ file, filter: { nope: 1 } }), /filter columns not found/);
  await assert.rejects(hy.parquetRead({ file, filter: { id: 1n } }), /rowFormat/);
  await assert.rejects(hy.parquetRead({ file, includeRowIndex: true }), /rowFormat/);
  await assert.rejects(parquetReadColumn({ file }), /expected columns/);
  assert.throws(() => parquetReadAsync({ file }), /requires metadata/);
  await assert.rejects(hy.parquetQuery({}), /AsyncBuffer/);
  await assert.rejects(hy.parquetQuery({ file, rowStart: -1 }), /positive/);
  await assert.rejects(hy.parquetQuery({ file, orderBy: 'nope' }), /orderBy column not found/);
});

test('filter operators select exactly the matching rows', async () => {
  const file = open('indexed');
  const all = range(0, 200);
  const cases = [
    [{ id: { $gt: 197n } }, [198, 199]],
    [{ id: { $gte: 198n } }, [198, 199]],
    [{ id: { $lt: 2n } }, [0, 1]],
    [{ id: { $lte: 1n } }, [0, 1]],
    [{ name: 'row-123' }, [123]],
    [{ name: { $eq: 'row-007' } }, [7]],
    [{ name: { $in: ['row-005', 'row-150', 'missing'] } }, [5, 150]],
    [{ score: { $eq: 12.5 } }, [50]],
    [{ name: { $eq: 'absent' } }, []],
    [{ $and: [{ id: { $gte: 10n } }, { id: { $lt: 13n } }] }, [10, 11, 12]],
    [{ $or: [{ id: { $lt: 1n } }, { id: { $gt: 198n } }] }, [0, 199]],
    [{ $nor: [{ id: { $gte: 2n } }] }, [0, 1]],
    [{ id: { $not: { $gte: 2n } } }, [0, 1]],
    [{ name: { $ne: 'row-000' } }, all.slice(1)],
    [{ name: { $nin: all.slice(1).map(pad) } }, [0]],
  ];
  // Pruning (statistics, bloom filters, page index) must never change the answer.
  for (const pruning of [false, true]) {
    for (const [filter, expected] of cases) {
      const rows = await hy.parquetReadObjects({ file, filter, useBloomFilters: pruning, usePageIndex: pruning });
      assert.deepEqual(ids(rows), expected, `pruning=${pruning}`);
    }
  }
  const projected = await hy.parquetReadObjects({ file, columns: ['name'], filter: { id: 3n }, filterStrict: false });
  assert.deepEqual(projected, [{ name: 'row-003' }]);
});

test('parquetQuery sorts, slices and filters', async () => {
  const file = open('dict-v2');
  const sorted = await hy.parquetQuery({ file, orderBy: 'price', rowStart: 1, rowEnd: 4 });
  assert.deepEqual(ids(sorted), [1, 2, 3]);
  const byGroup = await hy.parquetQuery({ file, orderBy: 'group', rowEnd: 2 });
  assert.deepEqual(byGroup.map((r) => r.group), ['blue', 'blue']);
  const filtered = await hy.parquetQuery({ file, filter: { flag: true }, rowStart: 1, rowEnd: 4 });
  assert.deepEqual(ids(filtered), [3, 6, 9]);
  const unbounded = await hy.parquetQuery({ file, filter: { id: { $gte: 198n } } });
  assert.deepEqual(ids(unbounded), [198, 199]);
  const projected = await hy.parquetQuery({ file, columns: ['name'], filter: { flag: true }, orderBy: 'id', rowEnd: 2 });
  assert.deepEqual(projected, [{ name: 'row-000' }, { name: 'row-003' }]);
  assert.equal((await hy.parquetQuery({ file, rowEnd: 5 })).length, 5);
});

test('parquetScan prunes ranges and reads columns lazily', async () => {
  const file = open('indexed');
  const full = await hy.parquetScan({ file });
  assert.deepEqual(full.ranges, [{ rowStart: 0, rowEnd: 100 }, { rowStart: 100, rowEnd: 200 }]);
  const first = await full.readColumn({ column: 'id', rowStart: 0, rowEnd: 100 });
  assert.equal(first.length, 100);
  const cached = await full.readColumn({ column: 'id', rowStart: 10, rowEnd: 13 });
  assert.deepEqual(Array.from(cached), [10n, 11n, 12n]);
  assert.deepEqual(await full.readColumn({ column: 'id', rowStart: 5, rowEnd: 5 }), []);
  assert.deepEqual(Array.from(await full.readColumn({ column: 'name', rowStart: 151, rowEnd: 153 })), [pad(151), pad(152)]);
  assert.throws(() => full.readColumn({ column: 'nope', rowStart: 0, rowEnd: 1 }), /not found in scan/);
  assert.throws(() => full.readColumn({ column: 'id', rowStart: -1, rowEnd: 1 }), /rowStart/);
  assert.throws(() => full.readColumn({ column: 'id', rowStart: 2, rowEnd: 1 }), /rowEnd/);
  assert.throws(() => full.readColumn({ column: 'id', rowStart: 90, rowEnd: 110 }), /outside scan ranges/);

  const pruned = await hy.parquetScan({ file, columns: ['name'], pruningFilter: { id: { $gte: 150n } } });
  assert.ok(pruned.ranges.every((r) => r.rowStart >= 100));
  assert.throws(() => pruned.readColumn({ column: 'name', rowStart: 0, rowEnd: 1 }), /outside scan ranges/);
  assert.deepEqual(Array.from(await pruned.readColumn({ column: 'name', rowStart: 199, rowEnd: 200 })), [pad(199)]);
});

test('internal adapter batches, projects and filters', async () => {
  const adapter = await createInternalParquetAdapter();
  const source = readFileSync(new URL('../fixtures/py-encoded.parquet', import.meta.url));
  const collect = async (iterable) => {
    const out = [];
    for await (const batch of iterable) out.push(batch);
    return out;
  };
  const batches = await collect(adapter.readBatches(source, { batchSize: 80 }));
  assert.deepEqual(batches.map((b) => b.length), [80, 80, 40]);
  const count = async (filters) => {
    const out = await collect(adapter.scanBatches(source, { columns: ['id', 'score'], filters }));
    return out.reduce((n, b) => n + b.length, 0);
  };
  const by = (op, value) => [{ column: 'score', op, value }];
  assert.equal(await count(by('eq', 1)), 1);
  assert.equal(await count(by('neq', 1)), 199);
  assert.equal(await count(by('gt', 49)), 3);
  assert.equal(await count(by('gte', 49)), 4);
  assert.equal(await count(by('lt', 1)), 4);
  assert.equal(await count(by('lte', 1)), 5);
  assert.equal(await count(by('in', [0, 0.25])), 2);
  assert.equal(await count((row) => row.score < 0.5), 2);
});
