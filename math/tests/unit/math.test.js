import test from 'node:test';
import assert from 'node:assert/strict';
import math from '@pymath/math';

test("constants and basic functions", () => {
  assert.equal(math.pi, Math.PI);
  assert.equal(math.sqrt(81), 9);
  assert.equal(math.degrees(Math.PI), 180);
  assert.equal(math.radians(180), Math.PI);
});

test("integer functions", () => {
  assert.equal(math.factorial(10), 3628800);
  assert.equal(math.factorial(30n), 265252859812191058636308480000000n);
  assert.equal(math.gcd(48, 18), 6);
  assert.equal(math.lcm(12, 18), 36);
  assert.equal(math.isqrt(81), 9);
  assert.equal(math.comb(5, 2), 10);
  assert.equal(math.perm(5, 2), 20);
});

test("floating point helpers", () => {
  assert.equal(math.hypot(3, 4), 5);
  assert.equal(math.dist([0, 0], [3, 4]), 5);
  assert.equal(math.isclose(0.1 + 0.2, 0.3), true);
  assert.equal(math.fsum([1e16, 1, -1e16]), 1);
  assert.deepEqual(math.modf(-3.25), [-0.25, -3]);
});

test("domain validation", () => {
  assert.throws(() => math.factorial(-1), RangeError);
  assert.throws(() => math.isqrt(-1), RangeError);
});
