import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { symbols, diff, integrate, solve, Poly } from '@pymath/sympy/sympy';

describe('CAS extensions', () => {
  it('diff', () => {
    const [x] = symbols('x');
    const d = diff(x.pow(3).add(x.mul(2)), 'x');
    // 3x^2 + 2
    assert.ok(Math.abs(d.evalf({ x: 2 }) - 14) < 1e-9);
  });
  it('integrate poly', () => {
    const [x] = symbols('x');
    const I = integrate(x, 'x', 0, 1);
    assert.ok(Math.abs(I - 0.5) < 1e-9);
  });
  it('solve linear', () => {
    const [x] = symbols('x');
    // 2x - 4 = 0
    const eq = x.mul(2).add(-4);
    assert.equal(solve(eq, 'x'), 2);
  });
  it('solve 2x2', () => {
    const [x, y] = symbols('x y');
    // x + y - 3 = 0, x - y - 1 = 0
    const r = solve([x.add(y).add(-3), x.sub(y).add(-1)], ['x', 'y']);
    assert.ok(Math.abs(r[0] - 2) < 1e-9);
    assert.ok(Math.abs(r[1] - 1) < 1e-9);
  });
  it('Poly', () => {
    const [x] = symbols('x');
    const p = Poly(x.pow(2).add(x.mul(3)).add(2), 'x');
    assert.equal(p.degree, 2);
    assert.equal(p.eval(1), 6);
  });
});
