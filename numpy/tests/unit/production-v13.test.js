import test from 'node:test';
import assert from 'node:assert/strict';
import { NDArray } from '@pymath/numpy/ndarray';

test('mixed advanced indices broadcast and obey separated-index placement',()=>{
 const a=NDArray.array([[[0,1],[2,3]],[[4,5],[6,7]],[[8,9],[10,11]]]);
 assert.deepEqual(a.getitem([0,2],[1,0],null).toArray(),[[2,3],[8,9]]);
 const b=NDArray.array([[0,1,2],[3,4,5],[6,7,8]]);
 const ix=NDArray.array([[0],[2]],{dtype:'int32'});
 assert.deepEqual(b.getitem(ix,[1,2]).shape,[2,2]);
 assert.deepEqual(b.getitem(ix,[1,2]).toArray(),[[1,2],[7,8]]);
 assert.deepEqual(a.getitem([0,2],null,[0,1]).shape,[2,2]);
 assert.deepEqual(b.getitem(NDArray.ELLIPSIS,[2,0]).toArray(),[[2,0],[5,3],[8,6]]);
});
