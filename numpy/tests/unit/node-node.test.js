import test from 'node:test';
import assert from 'node:assert/strict';
import math from '@pymath/math';
import { Matrix } from '@pymath/numpy/matrix';

test("Node entry point exposes the math and scientific APIs", () => {
  assert.equal(math.hypot(3, 4), 5);
  assert.equal(Matrix.from([[1, 0], [0, 1]]).determinant(), 1);
});
