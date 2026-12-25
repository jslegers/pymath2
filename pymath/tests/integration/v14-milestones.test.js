import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';
import { distributedMerge } from '@pymath/distributed/distributed';
import { NodeWorkerPool } from '@pymath/runtime/node';
import { toArrowRecordBatches } from '@pymath/io/arrow';
import { webgpuFFTOptimized, webgpuGemm } from '@pymath/accel/webgpu';

test('distributed hash join executes partition tasks in Node workers',async()=>{
 const pool=new NodeWorkerPool({size:2});
 try{
  const left=new DataFrame({id:[1,2,3],v:[10,20,30]});const right=new DataFrame({id:[2,3],w:[200,300]});
  const out=await distributedMerge(left,right,{on:'id',partitions:2,workerPool:pool});
  assert.deepEqual(out.toRecords().sort((a,b)=>a.id-b.id),[{id:2,v:20,w:200},{id:3,v:30,w:300}]);
 }finally{await pool.close();}
});

test('optional Arrow RecordBatch and GPU kernels fail with actionable environment errors',async()=>{
 await assert.rejects(()=>webgpuFFTOptimized([1,2,3]),/power-of-two/);
 if(!globalThis.navigator?.gpu){await assert.rejects(()=>webgpuFFTOptimized([1,2]),/WebGPU is not available/);await assert.rejects(()=>webgpuGemm([1],[1],1,1,1),/WebGPU is not available/);}
 await assert.rejects(async()=>{for await(const _ of toArrowRecordBatches([])){}},/apache-arrow/);
});
