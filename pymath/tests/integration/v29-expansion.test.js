import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';
import { scipy } from '@pymath/scipy/scipy';

describe('wasserstein / df pct_change', () => {
  it('wasserstein identical is 0', () => {
    assert.ok(scipy.stats.wasserstein_distance([1, 2, 3], [1, 2, 3]) < 1e-9);
  });
  it('df pct_change', () => {
    const df = new DataFrame({ x: [10, 20, 30] });
    const p = df.pct_change().toRecords();
    assert.equal(p[0].x, null);
    assert.equal(p[1].x, 1);
  });
});
