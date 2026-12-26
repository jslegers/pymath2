import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Series, DataFrame } from '@pymath/pandas/dataframe';

describe('pandas Series value_counts / pct_change / nlargest / ewm', () => {
  it('value_counts', () => {
    const s = new Series([1, 2, 2, 3]);
    const vc = s.value_counts();
    assert.equal(vc.at(0), 2); // 2 appears twice first when sorted desc by count
  });
  it('pct_change and nlargest', () => {
    const s = new Series([10, 20, 10]);
    assert.equal(s.pct_change().at(1), 1);
    assert.deepEqual(s.nlargest(2).toArray(), [20, 10]);
  });
  it('ewm span', () => {
    const s = new Series([1, 1, 1]);
    const e = s.ewm({ span: 3 }).toArray();
    assert.equal(e.length, 3);
    assert.ok(Math.abs(e[2] - 1) < 1e-9);
  });
});

describe('pandas DataFrame nlargest', () => {
  it('nlargest by column', () => {
    const df = new DataFrame({ a: [1, 5, 3], b: ['x', 'y', 'z'] });
    const top = df.nlargest(2, 'a').toRecords();
    assert.equal(top[0].a, 5);
    assert.equal(top[1].a, 3);
  });
});
