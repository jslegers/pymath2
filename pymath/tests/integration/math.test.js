import test from 'node:test';
import assert from 'node:assert/strict';

test("extended CPython-style functions", async () => {
  const m = await import("pymath");
  assert.equal(m.default.fabs(-3), 3);
  assert.equal(m.default.prod([2,3,4]), 24);
  assert.equal(m.default.prod([2n,3n]), 6n);
  assert.ok(Math.abs(m.default.erf(1)-0.84270079)<2e-7);
  assert.ok(Math.abs(m.default.gamma(5)-24)<1e-10);
  assert.ok(Math.abs(m.default.lgamma(5)-Math.log(24))<1e-10);
});
