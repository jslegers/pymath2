import test from 'node:test';
import assert from 'node:assert/strict';
import { registerParquetAdapter, clearParquetAdapter, scanParquetBatches } from '@pymath/io/parquet';
import { DataFrame } from '@pymath/pandas/dataframe';

test('v15 Parquet scan passes projection and predicates to capable adapters', async () => {
  let received;
  registerParquetAdapter({ async *readBatches() {}, async writeBatches() {}, async *scanBatches(_source, options) { received = options; yield { x: [1, 2] }; } });
  try {
    const batches = [];
    for await (const batch of scanParquetBatches('fixture.parquet', { columns: ['x'], filters: [['x', '>', 1]], batchSize: 64 })) batches.push(batch);
    assert.deepEqual(received.columns, ['x']);
    assert.deepEqual(received.filters, [['x', '>', 1]]);
    assert.ok(batches[0] instanceof DataFrame);
  } finally { clearParquetAdapter(); }
});
