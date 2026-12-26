import test from 'node:test';
import assert from 'node:assert/strict';
import { Complex } from '@pymath/math/complex';
import { integrate } from '@pymath/math/integration';
import { linearTable } from '@pymath/math/interpolation';
import * as s from '@pymath/math/statistics';

test("complex",()=>{const z=new Complex(1,2).mul(new Complex(3,-1));assert.equal(z.re,5);assert.equal(z.im,5);assert.equal(new Complex(3,4).abs(),5)});

test("integration/interpolation",()=>{assert.ok(Math.abs(integrate(x=>x*x,0,1)-1/3)<1e-9);assert.equal(linearTable([0,1,2],[0,2,4],1.5),3)});

test("statistics",()=>{assert.equal(s.mean([1,2,3,4]),2.5);assert.equal(s.median([1,4,2,3]),2.5);assert.equal(s.variance([1,2,3],{sample:false}),2/3)});
