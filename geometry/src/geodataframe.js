/** GeoPandas-inspired geometry-aware tabular data structures.
 * Spatial measurements and predicates are planar XY operations; CRS metadata is
 * tracked and checked, but reprojection is deliberately limited to supported pairs.
 */
import { DataFrame } from '@pymath/pandas/dataframe';
import { asGeometry, bounds, area, length, centroid, intersects, contains, within, distance } from './shapely.js';
import { toWebMercator, fromWebMercator } from './projections.js';

const missing = v => v == null || (typeof v === 'number' && Number.isNaN(v));
const bboxIntersects = (a,b) => !!a && !!b && a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const normalizeRows = data => data instanceof DataFrame ? data.toRecords() : Array.isArray(data) ? data.map(r=>({...r})) : (()=>{const keys=Object.keys(data??{}),n=Math.max(0,...keys.map(k=>data[k]?.length??0));return Array.from({length:n},(_,i)=>Object.fromEntries(keys.map(k=>[k,data[k][i]])));})();

export class GeoSeries {
  constructor(values=[], {crs=null,name='geometry'}={}) { this.values=Array.from(values,v=>missing(v)?null:asGeometry(v)); this.crs=crs; this.name=name; }
  get length(){return this.values.length;}
  at(i){return this.values[i];}
  toArray(){return [...this.values];}
  map(fn){return new GeoSeries(this.values.map(fn),{crs:this.crs,name:this.name});}
  get area(){return this.values.map(g=>g?area(g):null);}
  get lengthValues(){return this.values.map(g=>g?length(g):null);}
  get centroid(){return this.values.map(g=>g?centroid(g):null);}
  get bounds(){return this.values.map(g=>g?bounds(g):null);}
  intersects(other){const rhs=other instanceof GeoSeries?other.values:[other];return this.values.map((g,i)=>!!g&&!!rhs[i%rhs.length]&&intersects(g,rhs[i%rhs.length]));}
}

/** A tabular feature collection with one active geometry column. */
export class GeoDataFrame {
  constructor(data=[], {geometry='geometry',crs=null,index=null}={}) {
    this._df = new DataFrame(normalizeRows(data), index?{index}:{});
    this.geometryColumn = geometry;
    if (!this._df.columns.includes(geometry)) throw new RangeError(`geometry column '${geometry}' does not exist`);
    this.crs = crs;
    this._geometry = this._df.get(geometry).toArray().map(v=>missing(v)?null:asGeometry(v));
    this._spatialIndex = null;
  }
  get length(){return this._df.length;}
  get columns(){return [...this._df.columns];}
  get geometry(){return new GeoSeries(this._geometry,{crs:this.crs,name:this.geometryColumn});}
  get active_geometry_name(){return this.geometryColumn;}
  get total_bounds(){const bs=this._geometry.filter(Boolean).map(bounds);return bs.length?[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))]:null;}
  get area(){return this._geometry.map(g=>g?area(g):null);}
  get lengthValues(){return this._geometry.map(g=>g?length(g):null);}
  get centroid(){return this._geometry.map(g=>g?centroid(g):null);}
  get has_sindex(){return this._spatialIndex!==null;}
  get sindex(){if(!this._spatialIndex)this._spatialIndex=new SpatialIndex(this._geometry);return this._spatialIndex;}
  get(name){return name===this.geometryColumn?this.geometry:this._df.get(name);}
  toRecords(){return this._df.toRecords().map((r,i)=>({...r,[this.geometryColumn]:this._geometry[i]?.toJSON()??null}));}
  toGeoJSON(){return JSON.stringify(this.toGeoJSONFeatureCollection());}
  toGeoJSONFeatureCollection(){return {type:'FeatureCollection',features:this._df.toRecords().map((properties,i)=>{const p={...properties};delete p[this.geometryColumn];return {type:'Feature',geometry:this._geometry[i]?.toJSON()??null,properties:p};})};}
  static fromFeatures(input,{crs=null,geometry='geometry'}={}){const fc=typeof input==='string'?JSON.parse(input):input;const features=fc.type==='FeatureCollection'?fc.features:[fc];return new GeoDataFrame(features.map(f=>({...f.properties,[geometry]:f.geometry})),{crs,geometry});}
  set_crs(crs,{allowOverride=false}={}){if(this.crs&&this.crs!==crs&&!allowOverride)throw new Error('CRS is already set; pass allowOverride:true to replace metadata');return new GeoDataFrame(this.toRecords(),{geometry:this.geometryColumn,crs});}
  to_crs(crs){if(!this.crs)throw new Error('Cannot transform geometries without a source CRS');if(this.crs===crs)return this;let fn;if(this.crs==='EPSG:4326'&&crs==='EPSG:3857')fn=toWebMercator;else if(this.crs==='EPSG:3857'&&crs==='EPSG:4326')fn=fromWebMercator;else throw new Error(`Unsupported CRS transform: ${this.crs} -> ${crs}`);const rows=this.toRecords().map(r=>{r[this.geometryColumn]=transformGeometry(r[this.geometryColumn],fn);return r;});return new GeoDataFrame(rows,{geometry:this.geometryColumn,crs});}
  set_geometry(column,{crs=this.crs}={}){if(!this.columns.includes(column))throw new RangeError(`unknown geometry column ${column}`);return new GeoDataFrame(this._df.toRecords(),{geometry:column,crs});}
  cx(minX,minY,maxX,maxY){const ids=this.sindex.query([minX,minY,maxX,maxY]);return this._take(ids);}
  _take(ids){return new GeoDataFrame(ids.map(i=>this.toRecords()[i]),{geometry:this.geometryColumn,crs:this.crs});}
  sjoin(other,{how='inner',predicate='intersects',lsuffix='left',rsuffix='right'}={}){
    this._assertCRS(other);if(!['inner','left','right'].includes(how))throw new TypeError('how must be inner, left, or right');
    const test=predicate==='intersects'?intersects:predicate==='within'?within:predicate==='contains'?contains:null;if(!test)throw new TypeError(`unsupported spatial predicate: ${predicate}`);
    const left=this.toRecords(),right=other.toRecords(),out=[],matchedRight=new Set();
    for(let i=0;i<left.length;i++){if(!this._geometry[i]){if(how==='left')out.push(joinRows(left[i],null,this.geometryColumn,lsuffix,rsuffix));continue;}const candidates=other.sindex.query(bounds(this._geometry[i])??[-Infinity,-Infinity,Infinity,Infinity]);let hits=0;for(const j of candidates){if(other._geometry[j] && test(this._geometry[i],other._geometry[j])){hits++;matchedRight.add(j);out.push(joinRows(left[i],right[j],this.geometryColumn,lsuffix,rsuffix));}}if(!hits&&how==='left')out.push(joinRows(left[i],null,this.geometryColumn,lsuffix,rsuffix));}
    if(how==='right')for(let j=0;j<right.length;j++)if(!matchedRight.has(j))out.push(joinRows(null,right[j],other.geometryColumn,lsuffix,rsuffix));
    return new GeoDataFrame(out,{geometry:this.geometryColumn,crs:this.crs});
  }
  sjoin_nearest(other,{how='left',max_distance=Infinity,lsuffix='left',rsuffix='right'}={}){
    this._assertCRS(other);const right=other.toRecords(),out=[];
    for(let i=0;i<this.length;i++){if(!this._geometry[i]){if(how==='left')out.push({...joinRows(this.toRecords()[i],null,this.geometryColumn,lsuffix,rsuffix),distance:null});continue;}let best=-1,d=Infinity;for(let j=0;j<other.length;j++){if(!other._geometry[j])continue;const x=distance(this._geometry[i],other._geometry[j]);if(x<d){d=x;best=j;}}if(best>=0&&d<=max_distance)out.push({...joinRows(this.toRecords()[i],right[best],this.geometryColumn,lsuffix,rsuffix),distance:d});else if(how==='left')out.push({...joinRows(this.toRecords()[i],null,this.geometryColumn,lsuffix,rsuffix),distance:null});}
    return new GeoDataFrame(out,{geometry:this.geometryColumn,crs:this.crs});
  }
  clip(mask){const box=Array.isArray(mask)?mask:mask instanceof GeoDataFrame?mask.total_bounds:bounds(mask);if(!box||box.length!==4)throw new TypeError('clip currently accepts a geometry or [minX,minY,maxX,maxY] bounding box');return this._take(this.sindex.query(box));}
  dissolve(by,{agg='first'}={}){const keys=Array.isArray(by)?by:[by],groups=new Map(),rows=this.toRecords();for(const r of rows){const k=JSON.stringify(keys.map(c=>r[c]));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}const out=[];for(const group of groups.values()){const row={};for(const k of keys)row[k]=group[0][k];for(const c of this.columns){if(keys.includes(c)||c===this.geometryColumn)continue;const vals=group.map(r=>r[c]).filter(v=>!missing(v));row[c]=agg==='count'?vals.length:agg==='sum'?vals.reduce((s,v)=>s+Number(v||0),0):agg==='mean'?vals.reduce((s,v)=>s+Number(v),0)/(vals.length||1):vals[0]??null;}row[this.geometryColumn]=group.length===1?group[0][this.geometryColumn]:{type:'GeometryCollection',geometries:group.map(r=>r[this.geometryColumn]).filter(Boolean)};out.push(row);}return new GeoDataFrame(out,{geometry:this.geometryColumn,crs:this.crs});}
  explode(){const out=[];for(const r of this.toRecords()){const raw=r[this.geometryColumn];if(raw?.type==='MultiPoint'||raw?.type==='MultiLineString'||raw?.type==='MultiPolygon'){const type=raw.type.slice(5);for(const coordinates of raw.coordinates)out.push({...r,[this.geometryColumn]:{type,coordinates}});}else if(raw?.type==='GeometryCollection'){for(const geometry of raw.geometries)out.push({...r,[this.geometryColumn]:geometry});}else out.push(r);}return new GeoDataFrame(out,{geometry:this.geometryColumn,crs:this.crs});}
  _assertCRS(other){if(!(other instanceof GeoDataFrame))throw new TypeError('expected GeoDataFrame');if(this.crs!==other.crs)throw new Error(`CRS mismatch: ${this.crs} !== ${other.crs}`);}
}

export class SpatialIndex {
  constructor(geometries){this._items=geometries.map((g,i)=>({i,b:g?bounds(g):null})).filter(x=>x.b);}
  query(box){if(!Array.isArray(box)||box.length!==4)throw new TypeError('query expects [minX,minY,maxX,maxY]');return this._items.filter(x=>bboxIntersects(x.b,box)).map(x=>x.i);}
  get size(){return this._items.length;}
}
function joinRows(a,b,geometry,ls,rs){if(!a&&!b)return {};const out={...(a??{})};for(const [k,v] of Object.entries(b??{})){if(k===geometry)continue;out[k in out?`${k}_${rs}`:k]=v;}return out;}
function transformGeometry(raw,fn){if(!raw)return raw;const walk=c=>Array.isArray(c)&&typeof c[0]==='number'?fn(c):c.map(walk);return raw.type==='GeometryCollection'?{...raw,geometries:raw.geometries.map(g=>transformGeometry(g,fn))}:{...raw,coordinates:walk(raw.coordinates)};}
export const pointsFromXY=(xs,ys,{crs=null}={})=>new GeoSeries(xs.map((x,i)=>({type:'Point',coordinates:[x,ys[i]]})),{crs});
