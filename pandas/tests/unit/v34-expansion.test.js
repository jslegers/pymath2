import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';

describe('dataframe info / memory_usage', () => {
  it('info string', () => {
    const df = new DataFrame({ a: [1, 2], b: ['x', 'y'] });
    const s = df.info();
    assert.ok(s.includes('2 rows'));
    assert.ok(s.includes('float64') || s.includes('a:'));
  });
  it('memory_usage total', () => {
    const m = new DataFrame({ a: [1, 2, 3] }).memory_usage();
    assert.ok(m.__total__ > 0);
  });
});
