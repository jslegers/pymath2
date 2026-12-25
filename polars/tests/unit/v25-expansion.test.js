import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { col, lazy, fromRecords } from '@pymath/polars/polars';

describe('polars cumsum diff', () => {
  it('cumsum and diff', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: 2 }, { v: 3 }]))
      .withColumns(
        col('v').cumsum().alias('cs'),
        col('v').diff(1).alias('d')
      )
      .collect();
    assert.deepEqual(df.get('cs').toArray(), [1, 3, 6]);
    assert.equal(df.get('d').toArray()[0], null);
    assert.equal(df.get('d').toArray()[1], 1);
    assert.equal(df.get('d').toArray()[2], 1);
  });
});
