import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';
import { distributedMerge, runWithRecovery } from '@pymath/distributed/distributed';

test('distributed hash join supports differently named keys and local recovery',async()=>{
 const left=new DataFrame({id:[1,2,3,4],a:['a','b','c','d']});
 const right=new DataFrame({key:[3,1,4],b:['C','A','D']});
 const result=await distributedMerge(left,right,{leftOn:'id',rightOn:'key',how:'left',partitions:3});
 assert.deepEqual(result.toRecords().sort((x,y)=>x.id-y.id),[
  {id:1,a:'a',key:1,b:'A'},{id:2,a:'b',key:null,b:null},{id:3,a:'c',key:3,b:'C'},{id:4,a:'d',key:4,b:'D'}
 ]);
 let calls=0;const recovered=await runWithRecovery(['x'],async()=>{calls++;throw Error('worker lost');},{retries:1,fallback:()=>['local']});
 assert.equal(calls,2);assert.deepEqual(recovered,[['local']]);
});
