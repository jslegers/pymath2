import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('mannwhitneyu / welch', () => {
  it('mannwhitneyu separates distributions', () => {
    const r = scipy.stats.mannwhitneyu([1, 2, 3, 4], [20, 21, 22, 23]);
    assert.ok(r.pvalue < 0.05);
  });
  it('welch peaks near tone frequency', () => {
    const n = 256;
    const freq = 8 / n;
    const x = Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 8 * i / n));
    const { f, Pxx } = scipy.signal.welch(x, { nperseg: 128 });
    const peak = Pxx.indexOf(Math.max(...Pxx));
    assert.ok(Math.abs(f[peak] - freq) < 0.02 || Math.abs(f[peak] - 8 / 128) < 0.05);
  });
});
