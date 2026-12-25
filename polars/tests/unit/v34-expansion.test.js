import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

describe('polars round / isNull', () => {
  it('round preserves null', () => {
    const df = lazy(fromRecords([{ v: 1.26 }, { v: null }]))
      .withColumns(col('v').round(1).alias('r'), col('v').isNull().alias('n'))
      .collect();
    assert.equal(df.get('r').at(0), 1.3);
    assert.equal(df.get('r').at(1), null);
    assert.equal(df.get('n').at(1), true);
  });
});
