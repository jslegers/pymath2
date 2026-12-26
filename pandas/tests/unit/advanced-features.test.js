import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame, MultiIndex, mergeAsOf } from '@pymath/pandas/dataframe';

test('multi-column groupby, dataframe rolling and asof merge',()=>{const df=new DataFrame([{a:'x',b:1,v:2},{a:'x',b:1,v:4},{a:'y',b:2,v:8}]);assert.equal(df.groupBy(['a','b']).sum().length,2);assert.deepEqual(df.rolling(2,{minPeriods:1}).mean().get('v').toArray(),[2,3,6]);const l=new DataFrame([{t:2},{t:5}]),r=new DataFrame([{t:1,x:10},{t:4,x:40}]);assert.deepEqual(mergeAsOf(l,r,{on:'t'}).get('x').toArray(),[10,40]);const mi=new MultiIndex([['x',1],['y',2]],['g','n']);assert.deepEqual(mi.getLoc(['y']),[1]);});
