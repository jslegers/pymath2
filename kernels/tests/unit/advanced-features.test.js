import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryPool, LazyArray } from '@pymath/kernels/performance';

test('memory pool and lazy evaluation',()=>{const a=memoryPool.acquire(Float64Array,8);memoryPool.release(a);assert.ok(memoryPool.stats().buffers>0);let calls=0;const x=new LazyArray([2],()=>{calls++;return [1,2]});assert.deepEqual(x.map(v=>v*2).evaluate(),[2,4]);assert.equal(calls,1);});
