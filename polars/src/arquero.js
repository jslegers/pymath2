/** Arquero-inspired immutable table verbs over pymath's shared DataFrame storage. */
import { DataFrame, Series } from '@pymath/pandas/dataframe';
const asFrame=x=>x instanceof DataFrame?x:new DataFrame(x);
const rows=df=>df.toRecords();
const isMissing=v=>v==null||(typeof v==='number'&&Number.isNaN(v));
const expr=(v,row,i,all)=>typeof v==='function'?v(row,i,all):v;

export class Table {
  constructor(data){this._df=asFrame(data);Object.freeze(this);}
  get numRows(){return this._df.length;} get numCols(){return this._df.columns.length;} get columns(){return [...this._df.columns];}
  column(name){return this._df.get(name).toArray();}
  objects({limit=Infinity,offset=0,columns=null}={}){return rows(this._df).slice(offset,offset+limit).map(r=>columns?Object.fromEntries(columns.map(c=>[c,r[c]])):r);}
  array(name){return this.column(name);} toArray(){return this.objects();} toJSON(){return this.objects();}
  _next(data){return new Table(data);}
  filter(predicate){const a=rows(this._df);return this._next(a.filter((r,i)=>predicate(r,i,a)));}
  derive(spec){const a=rows(this._df);return this._next(a.map((r,i)=>({...r,...Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,expr(v,r,i,a)]))})));}
  assign(spec){return this.derive(spec);}
  select(...names){names=names.flat();if(names.length===1&&Array.isArray(names[0]))names=names[0];return this._next(rows(this._df).map(r=>Object.fromEntries(names.map(n=>[n,r[n]]))));}
  rename(mapping){return this._next(rows(this._df).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[mapping[k]??k,v]))));}
  orderby(...keys){keys=keys.flat();return this._next(rows(this._df).map((r,i)=>({r,i})).sort((a,b)=>{for(const key of keys){const desc=key?.direction==='desc',name=typeof key==='string'?key:key.name;const x=a.r[name],y=b.r[name];if(x<y)return desc?1:-1;if(x>y)return desc?-1:1;}return a.i-b.i;}).map(x=>x.r));}
  groupby(...keys){return new GroupedTable(this,keys.flat());}
  rollup(spec){return this.groupby().rollup(spec);}
  count(){return this.numRows;}
  distinct(...keys){keys=keys.flat();const seen=new Set();return this._next(rows(this._df).filter(r=>{const k=JSON.stringify((keys.length?keys:this.columns).map(c=>r[c]));if(seen.has(k))return false;seen.add(k);return true;}));}
  sample(n=1,{seed=42,replace=false}={}){let state=seed>>>0||1;const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);const a=rows(this._df);if(!replace&&n>a.length)throw new RangeError('sample larger than population');const out=[];for(let i=0;i<n&&a.length;i++)out.push(a[Math.floor(rand()*a.length)]);return this._next(out);}
  slice(start=0,end=this.numRows){return this._next(rows(this._df).slice(start,end));}
  head(n=5){return this.slice(0,n);} tail(n=5){return this.slice(Math.max(0,this.numRows-n));}
  filterNull(...names){names=names.flat();return this._next(rows(this._df).filter(r=>names.every(k=>!isMissing(r[k]))));}
  join(other,{on, leftKey=on,rightKey=on,how='inner',suffix='_right'}={}){const right=other instanceof Table?other._df:asFrame(other);return this._next(this._df.join(right,{leftOn:leftKey,rightOn:rightKey,how,suffixes:['_left',suffix]}).toRecords());}
  cross(other){const b=other instanceof Table?other.objects():asFrame(other).toRecords(),out=[];for(const a of rows(this._df))for(const r of b)out.push({...a,...Object.fromEntries(Object.entries(r).map(([k,v])=>[k in a?`${k}_right`:k,v]))});return this._next(out);}
  semijoin(other,{on}={}){const b=other instanceof Table?other.objects():asFrame(other).toRecords(),keys=Array.isArray(on)?on:[on],set=new Set(b.map(r=>JSON.stringify(keys.map(k=>r[k]))));return this._next(rows(this._df).filter(r=>set.has(JSON.stringify(keys.map(k=>r[k])))));}
  antijoin(other,{on}={}){const b=other instanceof Table?other.objects():asFrame(other).toRecords(),keys=Array.isArray(on)?on:[on],set=new Set(b.map(r=>JSON.stringify(keys.map(k=>r[k]))));return this._next(rows(this._df).filter(r=>!set.has(JSON.stringify(keys.map(k=>r[k])))));}
  pivot({on, index=[], value, reduce='sum',fill=null}={}){const idx=Array.isArray(index)?index:[index],vals=Array.isArray(value)?value:[value],groups=new Map(),pivotKeys=new Set();for(const r of rows(this._df)){const ik=JSON.stringify(idx.map(k=>r[k]));if(!groups.has(ik))groups.set(ik,{base:Object.fromEntries(idx.map(k=>[k,r[k]])),cells:new Map()});const key=String(r[on]),g=groups.get(ik);pivotKeys.add(key);for(const v of vals){const ck=`${key}|${v}`;if(!g.cells.has(ck))g.cells.set(ck,[]);g.cells.get(ck).push(r[v]);}}return this._next([...groups.values()].map(g=>{const out={...g.base};for(const k of pivotKeys)for(const v of vals){const a=(g.cells.get(`${k}|${v}`)??[]).filter(x=>!isMissing(x));out[`${k}|${v}`]=a.length?reduceValues(a,reduce):fill;}return out;}));}
  fold({as=['key','value'],fields=null}={}){const vs=fields??this.columns,id=this.columns.filter(c=>!vs.includes(c));return this._next(rows(this._df).flatMap(r=>vs.map(k=>({...Object.fromEntries(id.map(c=>[c,r[c]])),[as[0]]:k,[as[1]]:r[k]}))));}
  unroll(name){return this._next(rows(this._df).flatMap(r=>Array.isArray(r[name])?r[name].map(v=>({...r,[name]:v})): [r]));}
  toDataFrame(){return this._df;}
}
class GroupedTable {
  constructor(table,keys){this.table=table;this.keys=keys;}
  rollup(spec){const groups=new Map();for(const r of this.table.objects()){const k=JSON.stringify(this.keys.map(c=>r[c]));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}return new Table([...groups.values()].map(a=>{const out=Object.fromEntries(this.keys.map(k=>[k,a[0][k]]));for(const [name,fn] of Object.entries(spec))out[name]=typeof fn==='function'?fn(a.map(r=>r[name]??r)):reduceValues(a.map(r=>typeof fn==='string'?r[fn]:r[name]).filter(v=>!isMissing(v)),fn);return out;}));}
  count(){const groups=new Map();for(const r of this.table.objects()){const k=JSON.stringify(this.keys.map(c=>r[c]));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}return new Table([...groups.values()].map(a=>({...Object.fromEntries(this.keys.map(k=>[k,a[0][k]])),count:a.length})));}
}
function reduceValues(a,op){if(op==='count')return a.length;if(op==='min')return Math.min(...a.map(Number));if(op==='max')return Math.max(...a.map(Number));if(op==='mean'||op==='avg')return a.reduce((s,v)=>s+Number(v),0)/a.length;if(op==='median'){const x=a.map(Number).sort((a,b)=>a-b),m=x.length>>1;return x.length%2?x[m]:(x[m-1]+x[m])/2;}return a.reduce((s,v)=>s+Number(v),0);}
export const table=data=>new Table(data);
export const asc=name=>({name,direction:'asc'}), desc=name=>({name,direction:'desc'});
export const op=Object.freeze({sum:a=>reduceValues(a,'sum'),mean:a=>reduceValues(a,'mean'),min:a=>reduceValues(a,'min'),max:a=>reduceValues(a,'max'),count:a=>a.length,distinct:a=>new Set(a).size,first:a=>a[0],last:a=>a.at(-1),median:a=>reduceValues(a,'median')});
export const arquero=Object.freeze({table,Table,op,asc,desc});
export default arquero;
