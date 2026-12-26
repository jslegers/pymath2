/**
 * Shapely-inspired planar geometry model and operations.
 *
 * GeoJSON coordinate order is used throughout. Operations are Cartesian and
 * planar (not geodesic); Z/M ordinates are preserved by constructors but
 * topology and measurements use XY only.
 */
import { pointInRing, pointOnSegment, segmentIntersection } from './topology.js';
import { isConvex } from './polygon.js';
import { GeometryColumn } from './engine/column.js';
import { relatePredicate } from './engine/relate.js';

const TYPES = new Set(['Point','MultiPoint','LineString','LinearRing','MultiLineString','Polygon','MultiPolygon','GeometryCollection']);
const xy = (p) => {
  if (!Array.isArray(p) || p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) throw new TypeError('Coordinate must be a finite [x, y, ...] array');
  return [...p];
};
const ringArea = (r) => { let a=0; for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1];} return a/2; };
const closeRing = (r) => { const out=r.map(xy); if(out.length && (out[0][0]!==out.at(-1)[0] || out[0][1]!==out.at(-1)[1])) out.push([...out[0]]); return out; };
function coordinatesFor(type, c) {
  switch(type) {
    case 'Point': return xy(c);
    case 'MultiPoint': case 'LineString': return c.map(xy);
    case 'LinearRing': { const r=closeRing(c); if(r.length<4) throw new RangeError('LinearRing requires at least three distinct vertices'); return r; }
    case 'MultiLineString': return c.map(line=>line.map(xy));
    case 'Polygon': return c.map(closeRing);
    case 'MultiPolygon': return c.map(poly=>poly.map(closeRing));
    case 'GeometryCollection': return c.map(asGeometry).map(g=>g.toJSON());
    default: throw new TypeError(`Unsupported geometry type: ${type}`);
  }
}
export class Geometry {
  constructor(type, coordinates) {
    if (!TYPES.has(type)) throw new TypeError(`Unsupported geometry type: ${type}`);
    this.type=type;
    if(type==='GeometryCollection') this.geometries=coordinates.map(asGeometry);
    else this.coordinates=coordinatesFor(type,coordinates);
  }
  get isEmpty(){return this.type==='GeometryCollection'?this.geometries.every(g=>g.isEmpty):this.type==='Point'?false:this.coordinates.length===0;}
  get bounds(){return bounds(this);}
  get area(){return area(this);}
  get length(){return length(this);}
  get centroid(){return centroid(this);}
  get isValid(){return isValid(this);}
  get isSimple(){return isSimple(this);}
  distance(other){return distance(this,other);}
  intersects(other){return intersects(this,other);}
  contains(other){return contains(this,other);}
  within(other){return within(this,other);}
  covers(other){return covers(this,other);}
  touches(other){return touches(this,other);}
  disjoint(other){return disjoint(this,other);}
  buffer(d,options){return buffer(this,d,options);}
  convexHull(){return convexHull(this);}
  simplify(tolerance,options){return simplify(this,tolerance,options);}
  toJSON(){let c;if(this.type==='GeometryCollection')return {type:this.type,geometries:this.geometries.map(g=>g.toJSON())};if(this.type==='Point')c=[...this.coordinates];else if(this.type==='MultiPoint'||this.type==='LineString'||this.type==='LinearRing')c=this.coordinates.map(p=>[...p]);else if(this.type==='MultiLineString'||this.type==='Polygon')c=this.coordinates.map(r=>r.map(p=>[...p]));else c=this.coordinates.map(poly=>poly.map(r=>r.map(p=>[...p])));return {type:this.type,coordinates:c};}
}
export class Point extends Geometry { constructor(c){super('Point',c);} get x(){return this.coordinates[0];} get y(){return this.coordinates[1];} }
export class MultiPoint extends Geometry { constructor(c){super('MultiPoint',c);} }
export class LineString extends Geometry { constructor(c){if(!Array.isArray(c)||c.length<2)throw new RangeError('LineString requires at least two coordinates');super('LineString',c);} }
export class LinearRing extends Geometry { constructor(c){super('LinearRing',c);} }
export class MultiLineString extends Geometry { constructor(c){super('MultiLineString',c);} }
export class Polygon extends Geometry { constructor(c){if(!Array.isArray(c)||!c.length)throw new RangeError('Polygon requires an exterior ring');super('Polygon',c);} }
export class MultiPolygon extends Geometry { constructor(c){super('MultiPolygon',c);} }
export class GeometryCollection extends Geometry { constructor(g){super('GeometryCollection',g);} }

export function asGeometry(value) {
  if(value instanceof Geometry) return value;
  if(!value || typeof value!=='object') throw new TypeError('Expected a GeoJSON geometry');
  if(value.type==='Feature') return asGeometry(value.geometry);
  if(value.type==='FeatureCollection') return new GeometryCollection(value.features.map(f=>f.geometry));
  if(value.type==='GeometryCollection') return new GeometryCollection(value.geometries??[]);
  const constructors={Point,MultiPoint,LineString,LinearRing,MultiLineString,Polygon,MultiPolygon};
  const Ctor=constructors[value.type];
  if(!Ctor) throw new TypeError(`Unsupported geometry type: ${value.type}`);
  return new Ctor(value.coordinates);
}
function parts(g) { g=asGeometry(g); if(g.type==='GeometryCollection')return g.geometries.flatMap(parts); if(g.type==='MultiPoint')return g.coordinates.map(c=>new Point(c)); if(g.type==='MultiLineString')return g.coordinates.map(c=>new LineString(c)); if(g.type==='MultiPolygon')return g.coordinates.map(c=>new Polygon(c)); return [g]; }
function allCoords(g,out=[]) { g=asGeometry(g); if(g.type==='GeometryCollection'){for(const x of g.geometries)allCoords(x,out);} else {const walk=x=>{if(Array.isArray(x)&&typeof x[0]==='number')out.push(x);else if(Array.isArray(x))for(const y of x)walk(y);};walk(g.coordinates);} return out; }
export function getCoordinates(g){return allCoords(g).map(p=>[...p]);}
export function getParts(g){return parts(g).map(x=>x.toJSON());}
export function bounds(g){const cs=allCoords(g);if(!cs.length)return null;const xs=cs.map(p=>p[0]),ys=cs.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];}
export function area(g){g=asGeometry(g);if(g.type==='Polygon')return Math.max(0,Math.abs(ringArea(g.coordinates[0]))-g.coordinates.slice(1).reduce((s,r)=>s+Math.abs(ringArea(r)),0));if(g.type==='MultiPolygon')return g.coordinates.reduce((s,p)=>s+area(new Polygon(p)),0);if(g.type==='GeometryCollection'||g.type==='MultiPolygon')return parts(g).reduce((s,p)=>s+area(p),0);return 0;}
function lineLength(c){let n=0;for(let i=1;i<c.length;i++)n+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]);return n;}
export function length(g){g=asGeometry(g);if(g.type==='LineString'||g.type==='LinearRing')return lineLength(g.coordinates);if(g.type==='Polygon')return g.coordinates.reduce((s,r)=>s+lineLength(r),0);return parts(g).reduce((s,p)=>s+length(p),0);}
export function centroid(g){
  g=asGeometry(g);
  if(g.type==='Point')return [...g.coordinates];
  if(g.type==='Polygon'){
    let sx=0,sy=0,a=0;
    for(const [ri,r] of g.coordinates.entries()){
      let crossSum=0,cx=0,cy=0;
      for(let i=0;i<r.length-1;i++){const p=r[i],q=r[i+1],c=p[0]*q[1]-q[0]*p[1];crossSum+=c;cx+=(p[0]+q[0])*c;cy+=(p[1]+q[1])*c;}
      const signed=crossSum/2,weight=(ri===0?1:-1)*Math.abs(signed);
      if(Math.abs(signed)>1e-20){sx+=cx/(3*crossSum)*weight;sy+=cy/(3*crossSum)*weight;a+=weight;}
    }
    if(Math.abs(a)>1e-20)return [sx/a,sy/a];
  }
  if(g.type==='MultiPolygon'){
    let x=0,y=0,total=0;for(const p of g.coordinates){const poly=new Polygon(p),a=area(poly),c=centroid(poly);if(c&&a){x+=c[0]*a;y+=c[1]*a;total+=a;}}if(total)return [x/total,y/total];
  }
  const lineTypes=['LineString','LinearRing'];
  if(lineTypes.includes(g.type)){
    let x=0,y=0,total=0;for(let i=1;i<g.coordinates.length;i++){const a=g.coordinates[i-1],b=g.coordinates[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);x+=(a[0]+b[0])*0.5*l;y+=(a[1]+b[1])*0.5*l;total+=l;}if(total)return [x/total,y/total];
  }
  if(g.type==='MultiLineString'||g.type==='GeometryCollection'){
    const children=g.type==='MultiLineString'?g.coordinates.map(c=>new LineString(c)):g.geometries;
    const weighted=children.map(child=>({c:centroid(child),w:area(child)||length(child)})).filter(v=>v.c&&v.w>0);
    if(weighted.length){const total=weighted.reduce((s,v)=>s+v.w,0);return [weighted.reduce((s,v)=>s+v.c[0]*v.w,0)/total,weighted.reduce((s,v)=>s+v.c[1]*v.w,0)/total];}
  }
  const cs=allCoords(g);if(!cs.length)return null;let x=0,y=0;for(const p of cs){x+=p[0];y+=p[1];}return [x/cs.length,y/cs.length];
}
function lineSegments(g){g=asGeometry(g);const lines=[];const add=r=>{for(let i=1;i<r.length;i++)lines.push([r[i-1],r[i]]);};if(g.type==='LineString'||g.type==='LinearRing')add(g.coordinates);else if(g.type==='Polygon')g.coordinates.forEach(add);else if(g.type==='MultiLineString')g.coordinates.forEach(add);else if(g.type==='MultiPolygon')g.coordinates.forEach(p=>p.forEach(add));else if(g.type==='GeometryCollection')g.geometries.forEach(x=>lines.push(...lineSegments(x)));return lines;}
function pointCoords(g){g=asGeometry(g);if(g.type==='Point')return [g.coordinates];if(g.type==='MultiPoint')return g.coordinates;if(g.type==='GeometryCollection')return g.geometries.flatMap(pointCoords);return [];}
function polygonRings(g){g=asGeometry(g);if(g.type==='Polygon')return [g.coordinates];if(g.type==='MultiPolygon')return g.coordinates;if(g.type==='GeometryCollection')return g.geometries.flatMap(polygonRings);return [];}
function pointInPolygon(p,poly,boundary=true){const rings=poly.coordinates;const outer=pointInRing(p,rings[0]);if(outer<0)return false;if(outer===0)return boundary;for(let i=1;i<rings.length;i++){const h=pointInRing(p,rings[i]);if(h===0)return boundary;if(h>0)return false;}return true;}
function pointOnGeometry(p,g){g=asGeometry(g);if(g.type==='Point')return Math.hypot(p[0]-g.coordinates[0],p[1]-g.coordinates[1])<1e-10;if(g.type==='MultiPoint')return g.coordinates.some(q=>pointOnGeometry(p,new Point(q)));if(g.type==='Polygon')return pointInPolygon(p,g,true);if(g.type==='MultiPolygon')return g.coordinates.some(poly=>pointInPolygon(p,new Polygon(poly),true));if(g.type==='GeometryCollection')return g.geometries.some(x=>pointOnGeometry(p,x));return lineSegments(g).some(([a,b])=>pointOnSegment(p,a,b,1e-10));}
function segmentsIntersect(a,b){return segmentIntersection(a[0],a[1],b[0],b[1])!==null;}
/** Exact engine answer for point/polygon operands; undefined when the legacy path applies. */
function engine(name,a,b){
  const areal=g=>g.type==='Polygon'||g.type==='MultiPolygon',puntal=g=>g.type==='Point'||g.type==='MultiPoint';
  if(!(areal(a)&&(areal(b)||puntal(b)))&&!(areal(b)&&puntal(a)))return undefined;
  return relatePredicate(name,GeometryColumn.from([a]),0,GeometryColumn.from([b]),0);
}
export function intersects(a,b){a=asGeometry(a);b=asGeometry(b);const exact=engine('intersects',a,b);if(exact!==undefined)return exact;const pa=pointCoords(a),pb=pointCoords(b);if(pa.some(p=>pointOnGeometry(p,b))||pb.some(p=>pointOnGeometry(p,a)))return true;const sa=lineSegments(a),sb=lineSegments(b);if(sa.some(x=>sb.some(y=>segmentsIntersect(x,y))))return true;const ra=polygonRings(a),rb=polygonRings(b);if(ra.length&&allCoords(b).length&&pointInPolygon(allCoords(b)[0],new Polygon(ra[0])))return true;if(rb.length&&allCoords(a).length&&pointInPolygon(allCoords(a)[0],new Polygon(rb[0])))return true;return false;}
export function disjoint(a,b){return !intersects(a,b);}
export function contains(a,b){
  a=asGeometry(a);b=asGeometry(b);const exact=engine('contains',a,b);if(exact!==undefined)return exact;
  const pts=allCoords(b);if(!pts.length)return false;
  const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];
  if(a.type==='Point')return b.type==='Point'&&same(a.coordinates,b.coordinates);
  if(a.type==='MultiPoint')return (b.type==='Point'||b.type==='MultiPoint')&&pts.every(p=>a.coordinates.some(q=>same(p,q)));
  if(a.type==='Polygon')return pts.every(p=>pointInPolygon(p,a,false));
  if(a.type==='MultiPolygon')return pts.every(p=>a.coordinates.some(poly=>pointInPolygon(p,new Polygon(poly),false)));
  if(a.type==='GeometryCollection')return a.geometries.some(g=>contains(g,b));
  if(a.type==='LineString'||a.type==='LinearRing'){
    if(!pts.every(p=>pointOnGeometry(p,a)))return false;
    if(b.type==='Point')return !same(b.coordinates,a.coordinates[0])&&!same(b.coordinates,a.coordinates.at(-1));
    return true;
  }
  return false;
}
export function within(a,b){return contains(b,a);}
export function covers(a,b){a=asGeometry(a);b=asGeometry(b);const exact=engine('covers',a,b);if(exact!==undefined)return exact;const pts=allCoords(b);if(!pts.length)return false;if(a.type==='Polygon')return pts.every(p=>pointInPolygon(p,a,true));if(a.type==='MultiPolygon')return pts.every(p=>a.coordinates.some(poly=>pointInPolygon(p,new Polygon(poly),true)));return contains(a,b)||intersects(a,b)&&pts.every(p=>pointOnGeometry(p,a));}
export function touches(a,b){a=asGeometry(a);b=asGeometry(b);const exact=engine('touches',a,b);if(exact!==undefined)return exact;return intersects(a,b)&&!contains(a,b)&&!contains(b,a);}
function pointSegmentDistance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;if(!d)return Math.hypot(p[0]-a[0],p[1]-a[1]);const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
export function distance(a,b){a=asGeometry(a);b=asGeometry(b);if(intersects(a,b))return 0;let best=Infinity;const ac=allCoords(a),bc=allCoords(b),as=lineSegments(a),bs=lineSegments(b);for(const p of ac){for(const [x,y] of bs)best=Math.min(best,pointSegmentDistance(p,x,y));for(const q of bc)best=Math.min(best,Math.hypot(p[0]-q[0],p[1]-q[1]));}for(const p of bc)for(const [x,y] of as)best=Math.min(best,pointSegmentDistance(p,x,y));return Number.isFinite(best)?best:0;}
export function equalsExact(a,b,tolerance=0){a=asGeometry(a).toJSON();b=asGeometry(b).toJSON();const eq=(x,y)=>Array.isArray(x)&&Array.isArray(y)?x.length===y.length&&x.every((v,i)=>eq(v,y[i])):x&&y&&typeof x==='object'&&typeof y==='object'?Object.keys(x).length===Object.keys(y).length&&Object.keys(x).every(k=>eq(x[k],y[k])):typeof x==='number'&&typeof y==='number'?Math.abs(x-y)<=tolerance:x===y;return eq(a,b);}
export function isValid(g){try{g=asGeometry(g);if(g.type==='Polygon'||g.type==='MultiPolygon'){for(const p of g.type==='Polygon'?[g.coordinates]:g.coordinates){for(const r of p){if(r.length<4||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1]||Math.abs(ringArea(r))<1e-14)return false;}}}return allCoords(g).every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));}catch{return false;}}
export function isSimple(g){g=asGeometry(g);const segs=lineSegments(g);for(let i=0;i<segs.length;i++)for(let j=i+1;j<segs.length;j++){if(j===i+1)continue;const hit=segmentIntersection(...segs[i],...segs[j]);if(hit&&!(i===0&&j===segs.length-1&&g.type==='LinearRing'))return false;}return true;}
export function convexHull(g){const pts=allCoords(g).map(p=>[p[0],p[1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const unique=pts.filter((p,i)=>!i||p[0]!==pts[i-1][0]||p[1]!==pts[i-1][1]);if(unique.length<3)return unique.length===1?new Point(unique[0]):unique.length===2?new LineString(unique):new GeometryCollection([]);const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],hi=[];for(const p of unique){while(lo.length>=2&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}for(const p of [...unique].reverse()){while(hi.length>=2&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}return new Polygon([[...lo.slice(0,-1),...hi.slice(0,-1)]]);}
function dp(points,tol){if(points.length<=2)return points.map(p=>[...p]);let max=0,idx=0;for(let i=1;i<points.length-1;i++){const d=pointSegmentDistance(points[i],points[0],points.at(-1));if(d>max){max=d;idx=i;}}if(max<=tol)return [[...points[0]],[...points.at(-1)]];const l=dp(points.slice(0,idx+1),tol),r=dp(points.slice(idx),tol);return [...l.slice(0,-1),...r];}
export function simplify(g,tolerance,{preserveTopology=true}={}){g=asGeometry(g);if(!Number.isFinite(tolerance)||tolerance<0)throw new RangeError('tolerance must be non-negative and finite');const line=r=>{const out=dp(r,tolerance);return out.length>=2?out:r.slice(0,2);};if(g.type==='LineString')return new LineString(line(g.coordinates));if(g.type==='LinearRing'){const r=line(g.coordinates);if(r.length<4)return g;return new LinearRing(r);}if(g.type==='Polygon'){const rings=g.coordinates.map(r=>{const x=line(r);return x.length>=4?closeRing(x):r;});const p=new Polygon(rings);return preserveTopology&&!isValid(p)?g:p;}if(g.type==='MultiLineString')return new MultiLineString(g.coordinates.map(line));if(g.type==='MultiPolygon')return new MultiPolygon(g.coordinates.map(p=>p.map(r=>closeRing(line(r)))));if(g.type==='GeometryCollection')return new GeometryCollection(g.geometries.map(x=>simplify(x,tolerance,{preserveTopology})));return g;}
export function lineLocatePoint(line,p,{normalized=false}={}){const g=asGeometry(line);if(!['LineString','LinearRing'].includes(g.type))throw new TypeError('Expected LineString');let best=Infinity,along=0,total=0,bestAlong=0;for(let i=1;i<g.coordinates.length;i++){const a=g.coordinates[i-1],b=g.coordinates[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),d=pointSegmentDistance(xy(p),a,b);const t=len?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(len*len))):0;if(d<best){best=d;bestAlong=along+t*len;}along+=len;total+=len;}return normalized?(total?bestAlong/total:0):bestAlong;}
export function lineInterpolatePoint(line,distanceValue,{normalized=false}={}){const g=asGeometry(line);if(!['LineString','LinearRing'].includes(g.type))throw new TypeError('Expected LineString');const c=g.coordinates,total=lineLength(c);let d=normalized?distanceValue*total:distanceValue;d=Math.max(0,Math.min(total,d));for(let i=1;i<c.length;i++){const a=c[i-1],b=c[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=len||i===c.length-1){const t=len?d/len:0;return new Point([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}d-=len;}return new Point(c.at(-1));}
export function nearestPoints(a,b){a=asGeometry(a);b=asGeometry(b);if(intersects(a,b)){const p=allCoords(a).find(q=>pointOnGeometry(q,b))??allCoords(b).find(q=>pointOnGeometry(q,a));return p?[new Point(p),new Point(p)]:[new Point(allCoords(a)[0]),new Point(allCoords(b)[0])];}let best=Infinity,pair=null;const ac=allCoords(a),bc=allCoords(b),bs=lineSegments(b),as=lineSegments(a);for(const p of ac){for(const [x,y] of bs){const dx=y[0]-x[0],dy=y[1]-x[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p[0]-x[0])*dx+(p[1]-x[1])*dy)/d)):0,q=[x[0]+t*dx,x[1]+t*dy],v=Math.hypot(p[0]-q[0],p[1]-q[1]);if(v<best){best=v;pair=[p,q];}}for(const q of bc){const v=Math.hypot(p[0]-q[0],p[1]-q[1]);if(v<best){best=v;pair=[p,q];}}}for(const p of bc)for(const [x,y] of as){const dx=y[0]-x[0],dy=y[1]-x[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((p[0]-x[0])*dx+(p[1]-x[1])*dy)/d)):0,q=[x[0]+t*dx,x[1]+t*dy],v=Math.hypot(p[0]-q[0],p[1]-q[1]);if(v<best){best=v;pair=[q,p];}}return pair?pair.map(p=>new Point(p)):[];}
export function orient(polygon,{exteriorCCW=true}={}){const g=asGeometry(polygon);if(g.type!=='Polygon'&&g.type!=='MultiPolygon')throw new TypeError('Expected Polygon or MultiPolygon');const fix=poly=>poly.map((r,i)=>{const ccw=ringArea(r)>0,desired=i===0?exteriorCCW:!exteriorCCW;return ccw===desired?r.map(p=>[...p]):[...r].reverse().map(p=>[...p]);});return g.type==='Polygon'?new Polygon(fix(g.coordinates)):new MultiPolygon(g.coordinates.map(fix));}
export function buffer(g,distanceValue,{segments=32}={}){g=asGeometry(g);if(!Number.isFinite(distanceValue))throw new TypeError('buffer distance must be finite');if(!Number.isInteger(segments)||segments<4)throw new RangeError('segments must be an integer >= 4');if(g.type==='Point'){const [x,y]=g.coordinates,r=Math.abs(distanceValue);if(distanceValue<0)return new GeometryCollection([]);return new Polygon([Array.from({length:segments},(_,i)=>[x+r*Math.cos(i*2*Math.PI/segments),y+r*Math.sin(i*2*Math.PI/segments)])]);}if(g.type==='Polygon'){// Miter offsets are deliberately restricted to convex, hole-free rings.
    if(distanceValue===0)return g;if(g.coordinates.length!==1||!isConvex(g.coordinates[0].slice(0,-1)))throw new RangeError('Polygon buffer currently requires a convex polygon without holes');return offsetPolygonCompat(g,distanceValue);
  }throw new RangeError('Buffer currently supports Point and Polygon; line buffering and general topology-preserving offsets are not implemented');}
function offsetPolygonCompat(g,d){ // local miter offset avoids a module cycle through public API
  const ring=g.coordinates[0].slice(0,-1);if(g.coordinates.length!==1)throw new RangeError('Polygon buffering with holes is not yet supported');let signed=ringArea(ring);if(!signed)throw new RangeError('Degenerate polygon');const lines=ring.map((p,i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);if(!len)throw new RangeError('Duplicate adjacent vertices');const nx=(signed>0?dy:-dy)/len,ny=(signed>0?-dx:dx)/len;return {p:[p[0]+nx*d,p[1]+ny*d],v:[dx,dy]};});const out=[];for(let i=0;i<lines.length;i++){const a=lines[(i+lines.length-1)%lines.length],b=lines[i],cross=a.v[0]*b.v[1]-a.v[1]*b.v[0];if(Math.abs(cross)<1e-12){out.push(b.p);continue;}const t=((b.p[0]-a.p[0])*b.v[1]-(b.p[1]-a.p[1])*b.v[0])/cross;out.push([a.p[0]+t*a.v[0],a.p[1]+t*a.v[1]]);}return new Polygon([closeRing(out)]);
}

/** Geometry boundary: polygon rings, line endpoints, or an empty collection for points. */
export function boundary(value){const g=asGeometry(value);if(g.type==='Point'||g.type==='MultiPoint')return new GeometryCollection([]);if(g.type==='LineString'||g.type==='LinearRing'){const c=g.coordinates;return new MultiPoint([c[0],c.at(-1)]);}if(g.type==='Polygon')return new MultiLineString(g.coordinates);if(g.type==='MultiPolygon')return new MultiLineString(g.coordinates.flat());if(g.type==='MultiLineString')return new MultiPoint(g.coordinates.flatMap(c=>[c[0],c.at(-1)]));return new GeometryCollection(g.geometries.map(boundary));}
/** Axis-aligned rectangular envelope of a geometry. */
export function envelope(value){const b=bounds(value);if(!b)return new GeometryCollection([]);const [x0,y0,x1,y1]=b;if(x0===x1&&y0===y1)return new Point([x0,y0]);if(x0===x1||y0===y1)return new LineString([[x0,y0],[x1,y1]]);return new Polygon([[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]]);}
/** A point guaranteed to lie on or inside a non-empty geometry when practical. */
export function representativePoint(value){const g=asGeometry(value);if(g.type==='Point')return new Point(g.coordinates);if(g.type==='Polygon'){const c=centroid(g);if(c&&pointInPolygon(c,g,true))return new Point(c);const r=g.coordinates[0];for(let i=1;i<r.length;i++){const m=[(r[i-1][0]+r[i][0])/2,(r[i-1][1]+r[i][1])/2];if(pointInPolygon(m,g,true))return new Point(m);}return new Point(r[0]);}const c=centroid(g);return c?new Point(c):new GeometryCollection([]);}
export function reverse(value){const g=asGeometry(value);if(g.type==='Point')return g;if(g.type==='LineString'||g.type==='LinearRing')return g.type==='LineString'?new LineString([...g.coordinates].reverse()):new LinearRing([...g.coordinates].reverse());if(g.type==='Polygon')return new Polygon(g.coordinates.map(r=>[...r].reverse()));if(g.type==='MultiPoint')return new MultiPoint([...g.coordinates].reverse());if(g.type==='MultiLineString')return new MultiLineString(g.coordinates.map(r=>[...r].reverse()));if(g.type==='MultiPolygon')return new MultiPolygon(g.coordinates.map(p=>p.map(r=>[...r].reverse())));return new GeometryCollection([...g.geometries].reverse().map(reverse));}
/** Add vertices so no segment is longer than maxLength. */
export function segmentize(value,maxLength){const g=asGeometry(value);if(!Number.isFinite(maxLength)||maxLength<=0)throw new RangeError('maxLength must be positive and finite');const densify=r=>{const out=[];for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/maxLength);if(!i)out.push([...a]);else if(!out.length)out.push([...a]);for(let k=1;k<n;k++){const t=k/n;out.push(a.map((v,j)=>j<2?v+t*(b[j]-v):v));}out.push([...b]);}return out;};if(g.type==='LineString')return new LineString(densify(g.coordinates));if(g.type==='LinearRing')return new LinearRing(densify(g.coordinates));if(g.type==='Polygon')return new Polygon(g.coordinates.map(densify));if(g.type==='MultiLineString')return new MultiLineString(g.coordinates.map(densify));if(g.type==='MultiPolygon')return new MultiPolygon(g.coordinates.map(p=>p.map(densify)));if(g.type==='GeometryCollection')return new GeometryCollection(g.geometries.map(x=>segmentize(x,maxLength)));return g;}
/** Snap source vertices to target vertices/segments within tolerance. */
export function snap(source,target,tolerance){const g=asGeometry(source),t=asGeometry(target);if(!Number.isFinite(tolerance)||tolerance<0)throw new RangeError('tolerance must be non-negative and finite');const targetPoints=allCoords(t),targetSegments=lineSegments(t);const move=p=>{let best=tolerance+Number.EPSILON,q=p;for(const v of targetPoints){const d=Math.hypot(p[0]-v[0],p[1]-v[1]);if(d<best){best=d;q=v;}}for(const [a,b] of targetSegments){const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,u=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0,v=[a[0]+u*dx,a[1]+u*dy],d=Math.hypot(p[0]-v[0],p[1]-v[1]);if(d<best){best=d;q=v;}}return [...q,...p.slice(2)];};const map=r=>r.map(move);if(g.type==='Point')return new Point(move(g.coordinates));if(g.type==='MultiPoint')return new MultiPoint(map(g.coordinates));if(g.type==='LineString')return new LineString(map(g.coordinates));if(g.type==='LinearRing')return new LinearRing(map(g.coordinates));if(g.type==='Polygon')return new Polygon(g.coordinates.map(map));if(g.type==='MultiLineString')return new MultiLineString(g.coordinates.map(map));if(g.type==='MultiPolygon')return new MultiPolygon(g.coordinates.map(p=>p.map(map)));return new GeometryCollection(g.geometries.map(x=>snap(x,t,tolerance)));}
/** True when a ring is counter-clockwise. */
export function isCCW(ring){const c=ring instanceof Geometry?ring.coordinates:Array.isArray(ring)?ring:ring?.coordinates;if(!Array.isArray(c))throw new TypeError('Expected a coordinate ring');return ringArea(c)>0;}
