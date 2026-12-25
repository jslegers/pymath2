import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame, Series } from '@pymath/pandas/dataframe';

test('Series percentage change and DataFrame duplicate flags', () => {
  const s = new Series([100, 110, 99]);
  assert.deepEqual(s.pctChange().toArray(), [null, 0.1, -0.1]);
  assert.throws(() => s.pctChange(0), RangeError);
  const df = new DataFrame([{k:'a'}, {k:'b'}, {k:'a'}]);
  assert.deepEqual(df.duplicated(['k']).toArray(), [false, false, true]);
  assert.deepEqual(df.duplicated(['k'], 'last').toArray(), [true, false, false]);
});
