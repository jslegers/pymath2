import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy bootstrap ewma filters', () => {
  it('bootstrap CI contains mean for symmetric data', () => {
    const data = [1, 2, 3, 4, 5];
    const b = scipy.stats.bootstrap(data, (a) => a.reduce((s, x) => s + x, 0) / a.length, {
      n_resamples: 300,
      confidence_level: 0.9
    });
    assert.ok(b.confidence_interval[0] <= 3 && b.confidence_interval[1] >= 3);
  });
  it('ewma and gaussian_filter1d', () => {
    const e = scipy.stats.ewma([1, 1, 1], { alpha: 0.5 });
    assert.equal(e.length, 3);
    const g = scipy.signal.gaussian_filter1d([0, 1, 0], 0.5);
    assert.ok(g[1] > g[0]);
  });
});
