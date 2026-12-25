import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scipy } from '@pymath/scipy/scipy';

describe('scipy entropy', () => {
  it('uniform base 2', () => {
    assert.ok(Math.abs(scipy.stats.entropy([1, 1, 1, 1], null, { base: 2 }) - 2) < 1e-12);
  });
});
