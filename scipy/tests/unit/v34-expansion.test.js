import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy iqr', () => {
  it('iqr of 1..10', () => {
    assert.ok(Math.abs(scipy.stats.iqr([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) - 4.5) < 1e-12);
  });
});
