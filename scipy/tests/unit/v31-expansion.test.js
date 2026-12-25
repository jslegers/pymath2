import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy energy circmean kde', () => {
  it('energy distance zero for identical', () => {
    assert.ok(Math.abs(scipy.stats.energy_distance([1, 2, 3], [1, 2, 3])) < 1e-12);
  });
  it('circmean near 0 for wrap-around', () => {
    const m = scipy.stats.circmean([0.05, 2 * Math.PI - 0.05]);
    assert.ok(Math.abs(m) < 0.1 || Math.abs(m - 2 * Math.PI) < 0.1);
  });
  it('kde positive at center', () => {
    const kde = scipy.stats.gaussian_kde([0, 1, 2, 3, 4]);
    assert.ok(kde.pdf(2) > 0);
  });
});
