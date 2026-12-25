/** Distributed groupby using worker-side partial aggregation and deterministic coordinator merge. */
export async function distributedGroupBy(frame, by, aggregations = {}, { workerPool, partitions = 4 } = {}) {
  const keys=Array.isArray(by)?by:[by];
  for(const key of keys) if(!frame.columns.includes(key)) throw new RangeError(`unknown group key ${key}`);
  if(!Number.isInteger(partitions)||partitions<1) throw new RangeError('partitions must be positive');
  const records=frame.toRecords(), size=Math.ceil(records.length/partitions)||1, chunks=[];
  for(let i=0;i<records.length;i+=size) chunks.push(records.slice(i,i+size));
  const partial=async rows=>{
    const groups=new Map();
    for(const row of rows){const values=keys.map(k=>row[k]),id=JSON.stringify(values);let g=groups.get(id);if(!g){g={key:values,metrics:{}};for(const [col,ops] of Object.entries(aggregations))for(const op of(Array.isArray(ops)?ops:[ops]))g.metrics[`${col}:${op}`]={sum:0,count:0,min:Infinity,max:-Infinity};groups.set(id,g);}for(const [col,ops] of Object.entries(aggregations)){const v=row[col];if(v==null||!Number.isFinite(Number(v)))continue;for(const op of(Array.isArray(ops)?ops:[ops])){const m=g.metrics[`${col}:${op}`],n=Number(v);m.sum+=n;m.count++;m.min=Math.min(m.min,n);m.max=Math.max(m.max,n);}}}
    return [...groups.values()];
  };
  const parts=workerPool?.run?await Promise.all(chunks.map(rows=>workerPool.run('groupByPartial',{values:rows,keys,aggregations}))):await Promise.all(chunks.map(partial));
  const merged=new Map();for(const part of parts.flat()){const id=JSON.stringify(part.key);let g=merged.get(id);if(!g){g={key:part.key,metrics:{}};merged.set(id,g);}for(const [name,m] of Object.entries(part.metrics)){const t=g.metrics[name]??={sum:0,count:0,min:Infinity,max:-Infinity};t.sum+=m.sum;t.count+=m.count;t.min=Math.min(t.min,m.min);t.max=Math.max(t.max,m.max);}}
  const out=[];for(const g of merged.values()){const row=Object.fromEntries(keys.map((k,i)=>[k,g.key[i]]));for(const [name,m] of Object.entries(g.metrics)){const [col,op]=name.split(':');row[`${col}_${op}`]=op==='sum'?m.sum:op==='count'?m.count:op==='min'?(m.count?m.min:NaN):op==='max'?(m.count?m.max:NaN):(m.count?m.sum/m.count:NaN);}out.push(row);}const {DataFrame}=await import('@pymath/pandas/dataframe');return new DataFrame(out);
}
