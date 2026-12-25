import test from 'node:test';
import assert from 'node:assert/strict';
import { NDArray } from '@pymath/numpy/ndarray';

test('paired advanced indexing and assignment',()=>{
 const a=NDArray.array([[10,11,12],[20,21,22],[30,31,32]]);
 assert.deepEqual(a.advancedIndex([[0,2],[1,0]]).toArray(),[11,30]);
 a.setAdvanced([[0,2],[1,0]],[7,8]); assert.equal(a.get(0,1),7); assert.equal(a.get(2,0),8);
});
