import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Series } from '@pymath/pandas/dataframe';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

describe('series clip / polars strSlice', () => {
  it('clips values', () => {
    assert.deepEqual(new Series([0, 5, 10]).clip({ lower: 1, upper: 8 }).toArray(), [1, 5, 8]);
  });
  it('strSlice', () => {
    const df = lazy(fromRecords([{ t: 'abcd' }]))
      .withColumns(col('t').strSlice(1, 2).alias('mid'))
      .collect();
    assert.equal(df.get('mid').at(0), 'bc');
  });
});
