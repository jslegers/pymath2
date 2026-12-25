import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

describe('polars fill and string', () => {
  it('forwardFill isBetween strLen', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: null }, { v: 3 }]))
      .withColumns(col('v').forwardFill().alias('f'))
      .collect();
    assert.equal(df.get('f').at(1), 1);
    const b = lazy(fromRecords([{ x: 3 }]))
      .withColumns(col('x').isBetween(1, 5).alias('ok'))
      .collect();
    assert.equal(b.get('ok').at(0), true);
    const s = lazy(fromRecords([{ t: 'abc' }]))
      .withColumns(col('t').strLen().alias('n'))
      .collect();
    assert.equal(s.get('n').at(0), 3);
  });
});
