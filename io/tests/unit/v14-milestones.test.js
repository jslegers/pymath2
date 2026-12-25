import test from 'node:test';
import assert from 'node:assert/strict';
import { registerParquetAdapter, clearParquetAdapter, readParquetBatches, writeParquetBatches } from '@pymath/io/parquet';

test('Parquet adapter contract streams batches and writes through registered engine',async()=>{
 registerParquetAdapter({async *readBatches(){yield [{x:1},{x:2}];},async writeBatches(batches){const out=[];for await(const b of batches)out.push(b);return out.length;}});
 try{const frames=[];for await(const f of readParquetBatches('fixture.parquet'))frames.push(f);assert.equal(frames[0].length,2);assert.equal(await writeParquetBatches(frames),1);}finally{clearParquetAdapter();}
});
