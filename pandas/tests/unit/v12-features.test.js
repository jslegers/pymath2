import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame, MultiIndex, Categorical } from '@pymath/pandas/dataframe';
import { readCSVChunks } from '@pymath/pandas/out-of-core';

test('MultiIndex level selection, prefix slicing and sorting',()=>{
 const ix=new MultiIndex([['b',2],['a',1],['b',1]],['group','id']);
 assert.deepEqual(ix.getLevelValues('group'),['b','a','b']);
 assert.deepEqual(ix.sliceByPrefix(['b']).toArray(),[['b',2],['b',1]]);
 assert.deepEqual(ix.sort().toArray(),[['a',1],['b',1],['b',2]]);
 assert.deepEqual(ix.droplevel('group').toArray(),[[2],[1],[1]]);
});

test('categorical dictionary encoding preserves missing values',()=>{
 const c=new Categorical(['red','blue','red',null],{categories:['blue','red'],ordered:true});
 assert.deepEqual([...c.toCodes()],[1,0,1,-1]); assert.deepEqual(c.toArray(),['red','blue','red',null]); assert.equal(c.valueCounts().get('red'),2);
});

test('DataFrame categorical and setIndex',()=>{
 const df=new DataFrame([{region:'west',year:2024,v:2},{region:'east',year:2025,v:3}]);
 assert.deepEqual(df.categorical('region').getCategories(),['west','east']);
 const indexed=df.setIndex(['region','year']); assert.ok(indexed.index instanceof MultiIndex); assert.deepEqual(indexed.index.getLoc(['west',2024]),[0]);
});

test('out-of-core CSV reader emits bounded chunks',async()=>{
 const chunks=[]; for await(const df of readCSVChunks((async function*(){yield 'a,b\n1,x\n';yield '2,y\n3,z\n';})(),{chunkSize:2})) chunks.push(df.toRecords());
 assert.equal(chunks.length,2); assert.deepEqual(chunks[0],[{a:1,b:'x'},{a:2,b:'y'}]);
});
