import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix } from '@pymath/numpy/matrix';
import { Complex } from '@pymath/math/complex';
import { fft, ifft } from '@pymath/numpy/fft';

test("matrix",()=>{const a=Matrix.from([[2,1],[5,3]]);assert.ok(Math.abs(a.determinant()-1)<1e-12);assert.ok(a.solve([1,2]).every((v,i)=>Math.abs(v-[1,-1][i])<1e-12));assert.deepEqual(a.multiply(Matrix.identity(2)).toArray(),[[2,1],[5,3]])});

test("fft round trip",()=>{const a=[1,0,0,0].map(x=>new Complex(x,0));const b=ifft(fft(a));assert.ok(b.every((z,i)=>Math.abs(z.re-a[i].re)<1e-10&&Math.abs(z.im)<1e-10))});
