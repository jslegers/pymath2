import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame, crosstab } from '@pymath/pandas/dataframe';

describe('pandas pipe / crosstab', () => {
  it('pipe chains', () => {
    const df = new DataFrame({ a: [1, 5, 3] });
    const out = df.pipe((d) => d.nlargest(1, 'a'));
    assert.equal(out.toRecords()[0].a, 5);
  });
  it('crosstab counts', () => {
    const ct = crosstab(['x', 'x', 'y'], ['a', 'b', 'a']);
    const rec = ct.toRecords();
    assert.ok(rec.length >= 2);
  });
});
