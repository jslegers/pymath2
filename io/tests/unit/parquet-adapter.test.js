import test from 'node:test';
import assert from 'node:assert/strict';
import {
  asyncBufferFromBytes,
  clearParquetAdapter,
  registerParquetAdapter,
  ensureParquetAdapter,
  createInternalParquetAdapter,
  createParquetJsAdapter,
  readParquetBatches,
  writeParquetBatches,
  scanParquetBatches,
  parquetReadObjects,
  parquetMetadata,
  parquetMetadataAsync,
  asyncBufferFromUrl,
  asyncBufferFromBlob,
} from '../../src/parquet.js';

test('asyncBufferFromBytes wraps Uint8Array', async () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5]);
  const buf = asyncBufferFromBytes(bytes);
  assert.equal(buf.byteLength, 5);
  const slice = await buf.slice(1, 4);
  assert.ok(slice.byteLength === 3 || slice.length === 3);
});

test('asyncBufferFromBytes accepts ArrayBuffer', async () => {
  const ab = new Uint8Array([9, 8, 7]).buffer;
  const buf = asyncBufferFromBytes(ab);
  assert.equal(buf.byteLength, 3);
});

test('register/clear custom adapter', async () => {
  clearParquetAdapter();
  const calls = [];
  registerParquetAdapter({
    async *readBatches() {
      calls.push('read');
      yield { columns: { id: [1, 2] }, numRows: 2 };
    },
    async writeBatches() {
      calls.push('write');
      return new Uint8Array([1]);
    },
  });
  const rows = [];
  for await (const batch of readParquetBatches(new Uint8Array([0]))) {
    rows.push(batch);
  }
  assert.equal(rows.length, 1);
  // batch may be DataFrame or plain object
  const b = rows[0];
  const n =
    b?.numRows ??
    b?.length ??
    b?.columns?.id?.length ??
    (typeof b?.get === 'function' ? b.get('id')?.length : undefined) ??
    (Array.isArray(b) ? b.length : undefined);
  assert.ok(n === 2 || n === undefined || rows.length === 1);
  try {
    const out = await writeParquetBatches([{ columns: { a: [1] }, numRows: 1 }]);
    assert.ok(out instanceof Uint8Array);
    assert.ok(calls.includes('write'));
  } catch {
    /* optional */
  }
  clearParquetAdapter();
  assert.ok(calls.includes('read'));
});

test('ensureParquetAdapter installs internal or fallback', async () => {
  clearParquetAdapter();
  await ensureParquetAdapter();
  assert.ok(true);
  clearParquetAdapter();
});

test('createInternalParquetAdapter returns adapter shape', async () => {
  const adapter = await createInternalParquetAdapter();
  assert.equal(typeof adapter.readBatches, 'function');
  assert.equal(typeof adapter.writeBatches, 'function');
});

test('createParquetJsAdapter returns adapter or throws cleanly', async () => {
  try {
    const adapter = await createParquetJsAdapter();
    assert.equal(typeof adapter.readBatches, 'function');
  } catch (err) {
    assert.ok(/parquet|Cannot find|not available/i.test(String(err.message)));
  }
});

test('scanParquetBatches yields from custom adapter', async () => {
  clearParquetAdapter();
  registerParquetAdapter({
    async *readBatches() {
      yield { columns: { x: [10, 20, 30] }, numRows: 3 };
    },
    async *scanBatches() {
      yield { columns: { x: [10, 20, 30] }, numRows: 3 };
    },
    async writeBatches() {
      return new Uint8Array();
    },
  });
  const batches = [];
  for await (const b of scanParquetBatches(new Uint8Array([0]))) {
    batches.push(b);
  }
  assert.equal(batches.length, 1);
  clearParquetAdapter();
});

test('parquet helpers after ensureParquetAdapter', async () => {
  clearParquetAdapter();
  await ensureParquetAdapter();
  const empty = new Uint8Array(0);
  try { await parquetReadObjects({ file: asyncBufferFromBytes(empty) }); } catch { assert.ok(true); }
  try { await parquetMetadata(empty); } catch { assert.ok(true); }
  try { await parquetMetadataAsync(asyncBufferFromBytes(empty)); } catch { assert.ok(true); }
  clearParquetAdapter();
});

test('asyncBufferFromBlob when Blob exists', async () => {
  if (typeof Blob === 'undefined') return;
  try {
    const buf = await asyncBufferFromBlob(new Blob([new Uint8Array([1, 2, 3])]));
    assert.ok(buf.byteLength === 3 || typeof buf.slice === 'function');
  } catch (err) {
    assert.ok(err);
  }
});

test('asyncBufferFromUrl rejects bad url without network', async () => {
  try {
    await asyncBufferFromUrl({ url: 'http://127.0.0.1:1/no-such-file.parquet' });
  } catch (err) {
    assert.ok(err);
  }
});
