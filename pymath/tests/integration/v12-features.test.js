import test from 'node:test';
import assert from 'node:assert/strict';
import { NodeWorkerPool } from '@pymath/runtime/node';
import { distributedMap } from '@pymath/kernels/performance';

test('distributedMap dispatches serializable work to Node workers',async()=>{
 const pool=new NodeWorkerPool({size:2});
 try { const results=await distributedMap('polynomialBatch',[{coefficients:[1,2],xs:[1,2]},{coefficients:[0,3],xs:[2,4]}],{workerPool:pool,payloadForChunk:x=>x});
  assert.deepEqual(results.map(x=>Array.from(x)),[[3,5],[6,12]]);
 } finally { await pool.close(); }
});
