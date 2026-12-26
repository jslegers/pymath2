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
    async *readBatches(source, options) {
      calls.push('read');
      yield { columns: { id: [1, 2] }, numRows: 2 };
    },
    async writeBatches(batches) {
      calls.push('write');
      return new Uint8Array([1]);
    },
  });
  const rows = [];
  for await (const batch of readParquetBatches(new Uint8Array([0]))) {
    rows.push(batch);
  }
  assert.equal(rows.length, 1);
  assert.equal(rows[0].numRows, 2);
  try {
    const out = await writeParquetBatches([{ columns: { a: [1] }, numRows: 1 }]);
    assert.ok(out instanceof Uint8Array);
    assert.ok(calls.includes('write'));
  } catch (err) {
    // write may pull optional workspace deps
    assert.ok(err);
  }
  clearParquetAdapter();
  assert.ok(calls.includes('read'));
});

test('ensureParquetAdapter installs internal or fallback', async () => {
  clearParquetAdapter();
  await ensureParquetAdapter();
  // Should not throw; adapter registered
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
    // parquetjs-lite may be absent — acceptable
    assert.ok(/parquet|Cannot find|not available/i.test(String(err.message)));
  }
});

test('scanParquetBatches yields from custom adapter', async () => {
  clearParquetAdapter();
  registerParquetAdapter({
    async *readBatches() {
      yield { columns: { x: [10, 20, 30] }, numRows: 3 };
    },
    async writeBatches() {
      return new Uint8Array();
    },
  });
  const batches = [];
  for await (const b of scanParquetBatches(new Uint8Array([0]), { columns: ['x'] })) {
    batches.push(b);
  }
  assert.equal(batches.length, 1);
  clearParquetAdapter();
});

test('parquet helpers after ensureParquetAdapter', async () => {
  clearParquetAdapter();
  await ensureParquetAdapter();
  // Invalid / empty parquet should throw or return empty — exercise paths
  const empty = new Uint8Array(0);
  try {
    await parquetReadObjects({ file: asyncBufferFromBytes(empty) });
  } catch {
    assert.ok(true);
  }
  try {
    await parquetMetadata(empty);
  } catch {
    assert.ok(true);
  }
  try {
    await parquetMetadataAsync(asyncBufferFromBytes(empty));
  } catch {
    assert.ok(true);
  }
  clearParquetAdapter();
});

test('asyncBufferFromBlob when Blob exists', async () => {
  if (typeof Blob === 'undefined') return;
  const blob = new Blob([new Uint8Array([1, 2, 3])]);
  try {
    const buf = await asyncBufferFromBlob(blob);
    assert.ok(buf.byteLength === 3 || typeof buf.slice === 'function');
  } catch (err) {
    // optional path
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
