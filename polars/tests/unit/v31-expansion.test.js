import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

describe('polars isDuplicated quantile', () => {
  it('flags duplicates', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: 1 }, { v: 2 }]))
      .withColumns(col('v').isDuplicated().alias('d'))
      .collect();
    const flags = df.get('d').toArray();
    assert.deepEqual(flags, [true, true, false]);
  });
});
