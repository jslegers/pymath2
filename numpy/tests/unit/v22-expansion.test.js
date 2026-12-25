import test from 'node:test';
import assert from 'node:assert/strict';
import { histogram, bincount, meshgrid, gradient } from '@pymath/numpy/ndarray';

test('v22 numpy meshgrid, histogram, bincount and gradient',()=>{
 const [x,y]=meshgrid([1,2],[10,20]);
 assert.deepEqual(x.toArray(),[[1,2],[1,2]]);
 assert.deepEqual(y.toArray(),[[10,10],[20,20]]);
 assert.deepEqual(histogram([0,1,2,3],{bins:3,range:[0,3]})[0].toArray(),[1,1,2]);
 assert.deepEqual(bincount([0,1,1,3],{minlength:5}).toArray(),[1,2,0,1,0]);
 assert.deepEqual(gradient([0,1,4]).toArray(),[1,2,3]);
});
