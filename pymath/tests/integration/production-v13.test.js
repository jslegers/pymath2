import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';
import { distributedGroupBy } from '@pymath/distributed/groupby';
import { NodeWorkerPool } from '@pymath/runtime/node';

test('distributed groupby merges worker partial aggregates',async()=>{
 const df=new DataFrame({team:['a','b','a','b','a'],score:[1,2,3,4,5]});
 const local=await distributedGroupBy(df,'team',{score:['sum','mean','count']},{partitions:2});
 assert.deepEqual(local.toRecords(),[{team:'a',score_sum:9,score_mean:3,score_count:3},{team:'b',score_sum:6,score_mean:3,score_count:2}]);
 const pool=new NodeWorkerPool({size:2});
 try { const remote=await distributedGroupBy(df,'team',{score:['sum','count']},{workerPool:pool,partitions:3}); assert.deepEqual(remote.toRecords(),[{team:'a',score_sum:9,score_count:3},{team:'b',score_sum:6,score_count:2}]); }
 finally { await pool.close(); }
});
