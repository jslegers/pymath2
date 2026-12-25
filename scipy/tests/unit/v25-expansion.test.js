import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy ks_2samp', () => {
  it('identical samples have small D', () => {
    const r = scipy.stats.ks_2samp([1, 2, 3, 4], [1, 2, 3, 4]);
    assert.ok(r.statistic < 1e-12);
  });
  it('separated samples have larger D', () => {
    const r = scipy.stats.ks_2samp([1, 2, 3], [10, 11, 12]);
    assert.ok(r.statistic > 0.9);
  });
});
