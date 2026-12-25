import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

describe('polars', () => {
  it('shift rename melt withRowCount', () => {
    const out = lazy(fromRecords([{ x: 1 }, { x: 2 }, { x: 3 }]))
      .withColumns(col('x').shift(1).alias('prev'))
      .collect();
    assert.equal(out.get('prev').at(0), null);
    assert.equal(out.get('prev').at(1), 1);

    const melted = lazy(fromRecords([{ id: 1, a: 10, b: 20 }]))
      .withRowCount('rn')
      .rename({ a: 'A' })
      .melt({ idVars: ['id', 'rn'], valueVars: ['A', 'b'] })
      .collect();
    assert.equal(melted.length, 2);
    assert.ok(melted.columns.includes('variable'));
  });
});
