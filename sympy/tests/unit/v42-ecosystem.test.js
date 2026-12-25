import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { symbols, Rational, verifyFloat } from '@pymath/sympy/sympy';

describe('sympy exact verification', () => {
  it('rationals and symbols', () => {
    const [x, y] = symbols('x y');
    const e = x.add(y).mul(Rational.from(2));
    assert.equal(e.evalf({ x: 1, y: 2 }), 6);
    const r = new Rational(1, 3).add(new Rational(1, 6));
    assert.equal(r.toString(), '1/2');
  });
  it('verifyFloat', () => {
    const [x] = symbols('x');
    const e = x.pow(2).add(1);
    const v = verifyFloat(e, 5.0, { x: 2 });
    assert.equal(v.ok, true);
    assert.equal(v.exact, 5);
  });
});
