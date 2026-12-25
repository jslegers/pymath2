import test from 'node:test';
import assert from 'node:assert/strict';
import np from '@pymath/numpy/ndarray';

test('expanded NumPy helpers',()=>{assert.deepEqual(np.stack([[1,2],[3,4]]).toArray(),[[1,2],[3,4]]);assert.deepEqual(np.cumsum([1,2,3]).toArray(),[1,3,6]);assert.deepEqual(np.diag([1,2]).toArray(),[[1,0],[0,2]]);assert.equal(np.quantile([1,2,3,4],.5),2.5);assert.deepEqual(np.where([1,0],[4,4],[9,9]).toArray(),[4,9]);});
