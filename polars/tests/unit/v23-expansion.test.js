import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { col, lazy, fromRecords } from '@pymath/polars/polars';

describe('polars expr v23', () => {
  it('new expression methods', () => {
    const df = lazy(fromRecords([
      { name: 'Alice', score: 12 },
      { name: 'Bob', score: 7 },
      { name: 'Ann', score: 15 }
    ]))
      .filter(col('score').gt(8))
      .withColumns(
        col('name').startsWith('A').alias('a'),
        col('score').clip(0, 10).alias('clipped'),
        col('score').pow(2).alias('sq')
      )
      .collect();
    assert.ok(df.length >= 2);
    const names = df.get('name').toArray();
    assert.ok(names.includes('Alice') || names.includes('Ann'));
  });
});
