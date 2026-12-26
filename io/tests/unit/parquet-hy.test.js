import test from 'node:test';
import assert from 'node:assert/strict';
import {
  asyncBufferFromBytes,
  createInternalParquetAdapter,
  registerParquetAdapter,
  clearParquetAdapter,
  ensureParquetAdapter,
  parquetMetadata,
  asyncBufferFromUrl,
} from '../../src/parquet.js';

test('asyncBufferFromBytes wraps Uint8Array', async () => {
  const u8 = new Uint8Array([1, 2, 3, 4, 5]);
  const buf = asyncBufferFromBytes(u8);
  assert.equal(buf.byteLength, 5);
  const slice = await buf.slice(1, 4);
  assert.equal(slice.byteLength, 3);
});

test('asyncBufferFromBytes rejects bad input', () => {
  assert.throws(() => asyncBufferFromBytes(null), /must be/);
  assert.throws(() => asyncBufferFromBytes(42), /must be/);
});

test('createInternalParquetAdapter registers and is read-only on write', async () => {
  clearParquetAdapter();
  const adapter = await createInternalParquetAdapter();
  assert.equal(adapter.name, 'hyparquet-internal');
  registerParquetAdapter(adapter);
  await assert.rejects(() => adapter.writeBatches([]), /read-only/);
  clearParquetAdapter();
});

test('ensureParquetAdapter auto-registers internal engine', async () => {
  clearParquetAdapter();
  const a = await ensureParquetAdapter();
  assert.equal(a.name, 'hyparquet-internal');
  const b = await ensureParquetAdapter();
  assert.equal(a, b);
  clearParquetAdapter();
});

test('parquetMetadata rejects invalid footer', async () => {
  const junk = new ArrayBuffer(64);
  await assert.rejects(() => parquetMetadata(junk), /invalid|PAR1|parquet/i);
});

test('asyncBufferFromUrl is exported', async () => {
  assert.equal(typeof await asyncBufferFromUrl, 'function');
  // Don't hit network; just ensure the helper resolves to a function from hy
  const hy = await import('../../src/parquet/hy/index.js');
  assert.equal(typeof hy.asyncBufferFromUrl, 'function');
  assert.equal(typeof hy.parquetReadObjects, 'function');
  assert.equal(typeof hy.parquetMetadataAsync, 'function');
  assert.equal(typeof hy.snappyUncompress, 'function');
});

test('registerParquetAdapter validates shape', () => {
  assert.throws(() => registerParquetAdapter({}), /readBatches/);
  assert.throws(() => registerParquetAdapter(null), /readBatches/);
});
