import test from 'node:test';
import assert from 'node:assert/strict';
import { NDArray } from '@pymath/numpy/ndarray';

test('NumPy-like mixed advanced assignment broadcasts values into selected coordinates',()=>{
 const a=NDArray.array([[0,1,2],[3,4,5],[6,7,8]]);
 a.setitem([0,2],[9,8,7]);
 assert.deepEqual(a.toArray(),[[9,8,7],[3,4,5],[9,8,7]]);
 const b=NDArray.array([[[0,1],[2,3]],[[4,5],[6,7]],[[8,9],[10,11]]]);
 b.setitem([0,2],null,[[-1,-2],[-3,-4]]);
 assert.deepEqual(b.getitem([0,2],null).toArray(),[[[-1,-2],[-3,-4]],[[-1,-2],[-3,-4]]]);
 assert.throws(()=>a.setitem([0,1],[[1,2,3],[4,5,6],[7,8,9]]),/cannot broadcast/);
});
