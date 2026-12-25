import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { col, lazy, fromRecords } from '@pymath/polars/polars';

describe('polars rollingMean lag', () => {
  it('rolling mean and lag', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: 2 }, { v: 3 }, { v: 4 }]))
      .withColumns(
        col('v').rollingMean(2).alias('rm'),
        col('v').lag(1).alias('lag1')
      )
      .collect();
    const rm = df.get('rm').toArray();
    assert.equal(rm[0], 1);
    assert.equal(rm[1], 1.5);
    assert.equal(rm[3], 3.5);
    const lag = df.get('lag1').toArray();
    assert.equal(lag[0], null);
    assert.equal(lag[1], 1);
  });
});
