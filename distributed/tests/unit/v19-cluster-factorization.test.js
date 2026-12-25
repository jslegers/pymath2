import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuorumClusterRegistry } from '@pymath/distributed/distributed-runtime';

const stores=()=>Array.from({length:3},()=>{const m=new Map();return {async get(k){return m.get(k)},async set(k,v){m.set(k,v)},async delete(k){m.delete(k)},async list(prefix){return [...m].filter(([k])=>k.startsWith(prefix)).map(([,v])=>v)}}});

test('quorum registry replicates membership and rejects loss of write quorum',async()=>{
 const replicas=stores(),reg=createQuorumClusterRegistry({replicas,writeQuorum:2,now:()=>1000});
 await reg.register({id:'worker-a',endpoint:'http://127.0.0.1:8001',labels:{gpu:'yes'}});
 assert.equal((await reg.discover({labels:{gpu:'yes'}})).length,1);
 await reg.heartbeat('worker-a');assert.equal((await reg.discover()).length,1);
 replicas[0].set=async()=>{throw new Error('offline')};replicas[1].set=async()=>{throw new Error('offline')};
 await assert.rejects(()=>reg.register({id:'worker-b',endpoint:'http://127.0.0.1:8002'}),/quorum unavailable/);
});
