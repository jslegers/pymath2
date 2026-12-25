import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy sem / windows', () => {
  it('sem of range', () => {
    const s = scipy.stats.sem([1, 2, 3, 4, 5]);
    assert.ok(Math.abs(s - Math.sqrt(2.5 / 5)) < 1e-12);
  });
  it('hann window endpoints', () => {
    const w = scipy.signal.windows.hann(5);
    assert.ok(Math.abs(w[0]) < 1e-12);
    assert.ok(Math.abs(w[2] - 1) < 1e-12);
  });
});
