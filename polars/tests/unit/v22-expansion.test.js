import test from 'node:test';
import assert from 'node:assert/strict';
import { lazy, col } from '@pymath/polars/polars';

test('v22 polars expressions and lazy relational operators',()=>{
 const out=lazy([{name:'Ada',score:4},{name:'Lin',score:8},{name:'Ada',score:4}])
  .filter(col('score').between(4,8)).withColumn('upper',col('name').upper())
  .unique().collect();
 assert.deepEqual(out.toRecords(),[{name:'Ada',score:4,upper:'ADA'},{name:'Lin',score:8,upper:'LIN'}]);
});
