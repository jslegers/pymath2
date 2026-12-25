import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy extras', () => {
  it('wilcoxon kruskal theilslopes', () => {
    const w = scipy.stats.wilcoxon([1, 2, 3], [1.1, 1.9, 2.5]);
    assert.ok(w.pvalue >= 0 && w.pvalue <= 1);
    const k = scipy.stats.kruskal([1, 2], [10, 11]);
    assert.ok(k.statistic > 0);
    assert.ok(Number.isFinite(scipy.stats.theilslopes([1, 2, 3, 4]).slope));
  });
  it('CubicSpline hilbert zeta jaccard', () => {
    const f = scipy.interpolate.CubicSpline([0, 1, 2], [0, 1, 0]);
    assert.ok(Math.abs(f(1) - 1) < 1e-6);
    assert.equal(scipy.signal.hilbert([1, 0, -1, 0]).length, 4);
    assert.ok(Math.abs(scipy.special.zeta(2) - Math.PI ** 2 / 6) < 0.02);
    assert.equal(scipy.spatial.distance.jaccard([1, 1], [1, 0]), 0.5);
  });
});
