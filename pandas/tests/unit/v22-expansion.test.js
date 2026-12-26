import test from 'node:test';
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas/dataframe';

test('v22 pandas correlation and join',()=>{
 const a=new DataFrame({id:[1,2,3],x:[1,2,3],y:[2,4,6]});
 assert.equal(a.corr().get('x').at(1),1);
 const b=new DataFrame({id:[2,3],tag:['b','c']});
 assert.deepEqual(a.join(b,{on:'id',how:'left'}).toRecords(),[
  {id:1,x:1,y:2,tag:null},{id:2,x:2,y:4,tag:'b'},{id:3,x:3,y:6,tag:'c'}
 ]);
});
