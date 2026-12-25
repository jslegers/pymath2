import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lazy, fromRecords } from '@pymath/polars/polars';

describe('polars tail dropNulls sample median', () => {
  it('dropNulls and tail', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: null }, { v: 3 }, { v: 4 }]))
      .dropNulls()
      .tail(2)
      .collect();
    assert.equal(df.length, 2);
  });
  it('sample', () => {
    const df = lazy(fromRecords([{ v: 1 }, { v: 2 }, { v: 3 }, { v: 4 }, { v: 5 }]))
      .sample(2, { seed: 7 })
      .collect();
    assert.equal(df.length, 2);
  });
});
