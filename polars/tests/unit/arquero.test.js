import test from 'node:test';
import assert from 'node:assert/strict';
import { table, desc } from '../../src/arquero.js';
test('immutable table transformations and grouping',()=>{
 const t=table([{g:'a',x:1},{g:'a',x:3},{g:'b',x:2}]);
 const out=t.filter(d=>d.x>1).derive({y:d=>d.x*2}).groupby('g').rollup({total:a=>a.reduce((s,r)=>s+r.x,0)});
 assert.deepEqual(out.objects(),[{g:'a',total:3},{g:'b',total:2}]);
 assert.equal(t.numRows,3);
});
test('join, anti-join, pivot, fold and ordering',()=>{
 const a=table([{id:1,k:'x',v:2},{id:2,k:'y',v:4}]);
 assert.equal(a.semijoin([{id:2}],{on:'id'}).numRows,1);
 assert.equal(a.antijoin([{id:2}],{on:'id'}).numRows,1);
 assert.deepEqual(a.orderby(desc('v')).objects().map(r=>r.id),[2,1]);
 assert.equal(table([{id:1,a:2,b:3}]).fold({fields:['a','b']}).numRows,2);
 assert.equal(table([{id:1,k:'x',v:2},{id:1,k:'y',v:3}]).pivot({index:'id',on:'k',value:'v'}).numCols,3);
});
