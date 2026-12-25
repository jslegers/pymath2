import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('ttest_rel / cdist', () => {
  it('ttest_rel on identical pairs is ~0', () => {
    const r = scipy.stats.ttest_rel([1, 2, 3, 4], [1, 2, 3, 4]);
    assert.ok(Math.abs(r.statistic) < 1e-12);
  });
  it('cdist shape', () => {
    const D = scipy.spatial.distance.cdist([[0, 0]], [[3, 4], [0, 0]]);
    assert.equal(D.length, 1);
    assert.equal(D[0].length, 2);
    assert.equal(D[0][0], 5);
    assert.equal(D[0][1], 0);
  });
});
