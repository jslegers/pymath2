import {asarray,encodeNPY,decodeNPY} from '@pymath/numpy/ndarray';
import {unzipSync,zipSync} from './compression/hy/fflate.js';
import {DataFrame} from '@pymath/pandas/dataframe';
/** JSON encoding preserves typed array metadata and Date values. */
export function encodeArrayJSON(value){const a=asarray(value);return JSON.stringify({format:'pymath-array-v1',dtype:a.dtype,shape:a.shape,data:Array.from({length:a.size},(_,i)=>{const v=a._valueAtFlat(i);return Number.isNaN(v)?{$number:'NaN'}:v===Infinity?{$number:'Infinity'}:v===-Infinity?{$number:'-Infinity'}:v;})});}
export function decodeArrayJSON(text){const o=typeof text==='string'?JSON.parse(text):text;if(o?.format!=='pymath-array-v1'||!Array.isArray(o.shape)||!Array.isArray(o.data))throw new TypeError('invalid pymath array JSON');const data=o.data.map(v=>v&&v.$number==='NaN'?NaN:v&&v.$number==='Infinity'?Infinity:v&&v.$number==='-Infinity'?-Infinity:v);return asarray(data,o.dtype).reshape(o.shape);}
export function encodeDataFrameJSON(df,{orient='records'}={}){if(!(df instanceof DataFrame))df=new DataFrame(df);if(orient==='records')return JSON.stringify(df.toRecords().map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v instanceof Date?{$date:v.toISOString()}:v]))));if(orient==='columns')return JSON.stringify({columns:df.columns,index:df.index,data:df.toArrowTable().columns});throw new TypeError('orient must be records or columns');}
export function decodeDataFrameJSON(text){const o=JSON.parse(text,(_,v)=>v&&typeof v==='object'&&'$date'in v?new Date(v.$date):v);if(o&&typeof o==='object'&&!Array.isArray(o)&&Array.isArray(o.columns)&&o.data&&typeof o.data==='object'){const schema=Array.isArray(o.schema)?o.schema:o.columns.map(name=>{const vals=Array.isArray(o.data[name])?o.data[name]:[];const v=vals.find(x=>x!==null&&x!==undefined&&!(typeof x==='number'&&Number.isNaN(x)));const type=v instanceof Date?'timestamp':typeof v==='number'?'float64':typeof v==='boolean'?'bool':'utf8';return{name,type};});return DataFrame.fromArrowTable({schema,columns:o.data,index:o.index});}return new DataFrame(o);}
export {encodeNPY,decodeNPY};
export function toArrowInterchange(df){if(!(df instanceof DataFrame))df=new DataFrame(df);return df.toArrowTable();}
export function fromArrowInterchange(table){return DataFrame.fromArrowTable(table);}

/**
 * Encode several arrays as a NumPy .npz archive, like numpy.savez / savez_compressed.
 * An object's keys name the arrays; a list is named arr_0, arr_1, ... as NumPy does.
 *
 * @param {object|Array} arrays
 * @param {{ compressed?: boolean, level?: number }} [options] level (0-9) applies when compressed
 * @returns {Uint8Array}
 */
export function encodeNPZ(arrays,{compressed=false,level=6}={}){
  if(arrays===null||typeof arrays!=='object'||ArrayBuffer.isView(arrays))throw new TypeError('expected an object or list of arrays');
  const named=Array.isArray(arrays)?arrays.map((a,i)=>[`arr_${i}`,a]):Object.entries(arrays);
  const entries=Object.fromEntries(named.map(([name,a])=>[`${name}.npy`,encodeNPY(asarray(a))]));
  return zipSync(entries,{level:compressed?level:0});
}

/**
 * Decode a .npz archive into `{ name: NDArray }`. As in NumPy, members that
 * are not .npy files are returned as their raw bytes.
 */
export function decodeNPZ(bytes){
  return Object.fromEntries(Object.entries(unzipSync(bytes)).map(([file,data])=>
    file.endsWith('.npy')?[file.slice(0,-4),decodeNPY(data)]:[file,data]));
}

