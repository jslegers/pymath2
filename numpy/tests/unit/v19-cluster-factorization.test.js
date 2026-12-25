import test from 'node:test';
import assert from 'node:assert/strict';
import { blockedLU, blockedQR, blockedCholesky } from '@pymath/numpy/blocked-factorization';

const mul=(A,B)=>A.map((r,i)=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));

const transpose=A=>A[0].map((_,j)=>A.map(r=>r[j]));

const near=(A,B,tol=1e-8)=>A.every((r,i)=>r.every((x,j)=>Math.abs(x-B[i][j])<tol));

test('blocked LU reconstructs pivoted matrix',()=>{
 const A=[[0,2,1],[1,1,0],[2,0,1]],{L,U,pivots}=blockedLU(A,{blockSize:2});
 assert.ok(near(mul(L,U),pivots.map(i=>A[i])));
});

test('blocked Householder QR reconstructs input and Q is orthogonal',()=>{
 const A=[[2,1,0],[1,3,1],[0,1,2]],{Q,R}=blockedQR(A,{blockSize:2});
 assert.ok(near(mul(Q,R),A));assert.ok(near(mul(transpose(Q),Q),[[1,0,0],[0,1,0],[0,0,1]]));
});

test('tiled Cholesky reconstructs SPD input',()=>{
 const A=[[4,2,2],[2,5,1],[2,1,3]],{L}=blockedCholesky(A,{blockSize:2});
 assert.ok(near(mul(L,transpose(L)),A));
});
