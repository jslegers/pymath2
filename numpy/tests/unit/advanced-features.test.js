import test from 'node:test';
import assert from 'node:assert/strict';
import { NDArray } from '@pymath/numpy/ndarray';
import { maskedArray, take, put, linalg } from '@pymath/numpy/advanced';
import { fft, ifft, rfft, fftfreq } from '@pymath/numpy/fft';

test('advanced gather/scatter and masked arrays',()=>{const a=NDArray.array([[1,2],[3,4]]);assert.deepEqual(take(a,[3,0]).toArray(),[4,1]);put(a,[1],[9]);assert.equal(a.get(0,1),9);const m=maskedArray([1,2,3],[0,1,0]);assert.equal(m.mean(),2);assert.deepEqual(m.compressed().toArray(),[1,3]);});

test('linear algebra helpers and arbitrary-length FFT',()=>{const A=NDArray.array([[2,1],[1,3]]);assert.deepEqual(linalg.solve(A,[5,6]).toArray(),[1.8,1.4]);assert.equal(linalg.det(A),5);const x=[1,2,3];const y=ifft(fft(x)).map(z=>z.re);y.forEach((v,i)=>assert.ok(Math.abs(v-x[i])<1e-9));assert.equal(rfft(x).length,2);assert.equal(fftfreq(4).length,4);});
