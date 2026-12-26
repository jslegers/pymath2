import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Series, DataFrame, from_records, from_dict } from '@pymath/pandas/dataframe';

describe('pandas series extras', () => {
  it('mode idx cum where', () => {
    assert.deepEqual(new Series([1, 2, 2, 3]).mode().toArray(), [2]);
    assert.equal(new Series([3, 1, 2], { index: ['a', 'b', 'c'] }).idxmin(), 'b');
    assert.deepEqual(new Series([1, 2, 4]).cumprod().toArray(), [1, 2, 8]);
    assert.deepEqual(new Series([1, 2, 3]).where([true, false, true], -1).toArray(), [1, -1, 3]);
  });
});

describe('pandas frame extras', () => {
  it('prefix cov from_records', () => {
    const df = new DataFrame({ a: [1, 2], b: [3, 4] });
    assert.deepEqual(df.add_prefix('x_').columns, ['x_a', 'x_b']);
    assert.ok(df.cov().get('a').at(0) > 0);
    assert.equal(from_records([{ a: 1 }]).length, 1);
    assert.equal(from_dict({ a: [1, 2] }).length, 2);
  });
});
