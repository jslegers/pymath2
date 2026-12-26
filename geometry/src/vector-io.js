/** Pure JavaScript GeoPackage and ESRI Shapefile I/O (browser and Node.js).
 * GeoPackage SQLite storage is handled by sql.js (WASM SQLite); no Python/GDAL/Fiona.
 */
const EXTENSIONS = new Set(['.gpkg', '.shp']);
const isNode = typeof process !== 'undefined' && !!process.versions?.node;
const enc = new TextEncoder();
const dec = new TextDecoder();

function bytesOf(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  throw new TypeError('Expected Uint8Array, ArrayBuffer, or Blob data');
}
async function inputBytes(source) {
  if (typeof source === 'string') {
    if (!isNode) throw new TypeError('Browser reads accept a Blob, ArrayBuffer, or Uint8Array, not a filesystem path');
    const fs = await import('node:fs/promises');
    return new Uint8Array(await fs.readFile(source));
  }
  if (typeof Blob !== 'undefined' && source instanceof Blob) return new Uint8Array(await source.arrayBuffer());
  return bytesOf(source);
}
async function outputBytes(target, data) {
  if (typeof target === 'string') {
    if (!isNode) return data;
    const fs = await import('node:fs/promises');
    await fs.writeFile(target, data);
    return { path: target, byteLength: data.byteLength };
  }
  return data;
}
function extOf(value) {
  const ext = typeof value === 'string' ? (value.match(/\.[^.\\/]+$/)?.[0] ?? '').toLowerCase() : '';
  if (!EXTENSIONS.has(ext)) throw new TypeError('Only .gpkg and .shp vector files are supported');
  return ext;
}
function assertCollection(data) {
  if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) throw new TypeError('data must be a GeoJSON FeatureCollection with a features array');
}
function wkb(geometry) {
  const chunks = [];
  const u8 = n => { const a = new Uint8Array(1); a[0] = n; chunks.push(a); };
  const u32 = n => { const a = new Uint8Array(4); new DataView(a.buffer).setUint32(0, n, true); chunks.push(a); };
  const f64 = n => { const a = new Uint8Array(8); new DataView(a.buffer).setFloat64(0, n, true); chunks.push(a); };
  const coord = c => { if (!Array.isArray(c) || c.length < 2) throw new TypeError('Coordinates must contain at least X and Y'); if (c.length > 2) throw new Error('3D coordinates are not supported by this vector I/O build; provide XY coordinates'); f64(c[0]); f64(c[1]); };
  const ring = r => { u32(r.length); r.forEach(coord); };
  const line = l => ring(l);
  const multi = (type, list) => { u32(list.length); list.forEach(g => chunks.push(wkb(g))); };
  u8(1);
  const types = { Point:1, LineString:2, Polygon:3, MultiPoint:4, MultiLineString:5, MultiPolygon:6, GeometryCollection:7 };
  const t = types[geometry.type]; if (!t) throw new TypeError(`Unsupported geometry type: ${geometry.type}`); u32(t);
  switch (geometry.type) {
    case 'Point': coord(geometry.coordinates); break;
    case 'LineString': line(geometry.coordinates); break;
    case 'Polygon': u32(geometry.coordinates.length); geometry.coordinates.forEach(ring); break;
    case 'MultiPoint': multi(geometry.type, geometry.coordinates.map(coordinates => ({ type:'Point', coordinates }))); break;
    case 'MultiLineString': multi(geometry.type, geometry.coordinates.map(coordinates => ({ type:'LineString', coordinates }))); break;
    case 'MultiPolygon': multi(geometry.type, geometry.coordinates.map(coordinates => ({ type:'Polygon', coordinates }))); break;
    case 'GeometryCollection': multi(geometry.type, geometry.geometries); break;
  }
  const size = chunks.reduce((n, a) => n + a.length, 0), out = new Uint8Array(size); let off = 0;
  for (const a of chunks) { out.set(a, off); off += a.length; } return out;
}
function parseWkb(bytes, offset = 0) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let p = offset;
  const read = (size, fn, little) => { const x = v[fn](p, little); p += size; return x; };
  const parse = () => {
    const little = read(1,'getUint8') === 1; const type = read(4,'getUint32',little) & 0xfff;
    const count = () => read(4,'getUint32',little); const xy = () => [read(8,'getFloat64',little), read(8,'getFloat64',little)];
    const coords = () => Array.from({length:count()}, xy);
    const types = {1:'Point',2:'LineString',3:'Polygon',4:'MultiPoint',5:'MultiLineString',6:'MultiPolygon',7:'GeometryCollection'};
    const name = types[type]; if (!name) throw new Error(`Unsupported WKB geometry type ${type}`);
    if (type === 1) return { type:name, coordinates:xy() };
    if (type === 2) return { type:name, coordinates:coords() };
    if (type === 3) return { type:name, coordinates:Array.from({length:count()}, coords) };
    const n = count(), geometries = Array.from({length:n}, parse);
    if (type === 7) return { type:name, geometries };
    return { type:name, coordinates:geometries.map(g => type === 4 ? g.coordinates : g.coordinates) };
  };
  return { geometry:parse(), bytesRead:p-offset };
}
function gpkgGeom(geometry, srsId) {
  const body = wkb(geometry), header = new Uint8Array(8), v = new DataView(header.buffer);
  header[0] = 0x47; header[1] = 0; header[2] = 1; header[3] = 0; v.setInt32(4, srsId, true);
  const out = new Uint8Array(header.length + body.length); out.set(header); out.set(body, header.length); return out;
}
function parseGpkgGeom(bytes) {
  if (bytes[0] !== 0x47) throw new Error('Invalid GeoPackage geometry header');
  const flags = bytes[3], envelope = (flags >> 1) & 7, sizes = [0,32,48,48,64];
  const offset = 8 + (sizes[envelope] ?? 0);
  return parseWkb(bytes, offset).geometry;
}
async function initSqlJs() {
  let mod;
  try {
    mod = await import('sql.js');
  } catch (cause) {
    const error = new Error(
      'GeoPackage support requires the bundled sql.js runtime. Install the project from its lockfile ' +
      '(npm ci) or use the published @pymath/geometry package, which includes sql.js. ' +
      'Shapefile I/O does not require this dependency.',
      { cause },
    );
    error.code = 'PYMATH_SQLJS_UNAVAILABLE';
    throw error;
  }
  const init = mod.default ?? mod;
  let entry;
  try {
    entry = import.meta.resolve('sql.js');
  } catch (cause) {
    throw new Error('sql.js was loaded, but its runtime location could not be resolved for the SQLite WebAssembly file.', { cause });
  }
  return init({ locateFile: file => {
    const url = new URL(file, entry);
    return isNode ? decodeURIComponent(url.pathname) : url.href;
  } });
}
function quote(s) { return `"${String(s).replaceAll('"','""')}"`; }
function geometryType(features) { return features.find(f => f.geometry)?.geometry.type ?? 'GEOMETRY'; }
function propertyColumns(features) {
  const keys = [...new Set(features.flatMap(f => Object.keys(f.properties ?? {})))];
  return keys.map(key => {
    if (['fid','geom'].includes(key.toLowerCase())) throw new Error(`Property name ${key} is reserved by GeoPackage`);
    const vals = features.map(f => f.properties?.[key]).filter(v => v != null);
    const type = vals.every(v => typeof v === 'number' && Number.isInteger(v)) ? 'INTEGER' : vals.every(v => typeof v === 'number') ? 'REAL' : vals.every(v => typeof v === 'boolean') ? 'INTEGER' : 'TEXT';
    return { key, type };
  });
}
function srsFrom(crs) {
  if (typeof crs === 'number') return crs;
  const match = String(crs ?? 'EPSG:4326').match(/(?:EPSG[:/]|urn:ogc:def:crs:EPSG::)(\d+)/i);
  return match ? Number(match[1]) : 4326;
}
async function readGpkg(bytes, options = {}) {
  const SQL = await initSqlJs(), db = new SQL.Database(bytes);
  try {
    const layers = db.exec("SELECT table_name, srs_id FROM gpkg_contents WHERE data_type='features'")[0]?.values ?? [];
    const selected = options.layer ?? layers[0]?.[0];
    if (!selected) throw new Error('GeoPackage contains no feature layers');
    const info = layers.find(row => row[0] === selected); if (!info) throw new Error(`GeoPackage layer not found: ${selected}`);
    const columns = db.exec(`PRAGMA table_info(${quote(selected)})`)[0]?.values ?? [];
    const geomStmt = db.prepare('SELECT column_name FROM gpkg_geometry_columns WHERE table_name=?');
    geomStmt.bind([selected]); const geomCol = geomStmt.step() ? geomStmt.get()[0] : 'geom'; geomStmt.free();
    const names = columns.map(c => c[1]);
    const rows = db.exec(`SELECT * FROM ${quote(selected)}`)[0];
    const features = (rows?.values ?? []).map(row => {
      const record = Object.fromEntries(names.map((n,i) => [n,row[i]]));
      const geometry = record[geomCol] ? parseGpkgGeom(new Uint8Array(record[geomCol])) : null;
      const properties = Object.fromEntries(Object.entries(record).filter(([k]) => k !== geomCol && k !== 'fid'));
      return { type:'Feature', id:record.fid, geometry, properties };
    });
    return { type:'FeatureCollection', features, crs:`EPSG:${info[1]}`, layer:selected, driver:'GPKG' };
  } finally { db.close(); }
}
async function writeGpkg(data, options = {}) {
  const SQL = await initSqlJs(), db = new SQL.Database(), layer = options.layer ?? 'features', srs = srsFrom(options.crs), cols = propertyColumns(data.features), geom = geometryType(data.features);
  if (![4326, 3857].includes(srs)) throw new Error(`GeoPackage writer currently has built-in CRS definitions for EPSG:4326 and EPSG:3857; provide one of these or extend the SRS definition table for EPSG:${srs}`);
  db.run('PRAGMA application_id=1196444487; PRAGMA user_version=10300');
  db.run('CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT NOT NULL,srs_id INTEGER NOT NULL PRIMARY KEY,organization TEXT NOT NULL,organization_coordsys_id INTEGER NOT NULL,definition TEXT NOT NULL,description TEXT)');
  db.run('INSERT INTO gpkg_spatial_ref_sys VALUES (?,?,?,?,?,?)',['Undefined Cartesian SRS',-1,'NONE',-1,'undefined','']);
  db.run('INSERT INTO gpkg_spatial_ref_sys VALUES (?,?,?,?,?,?)',['Undefined geographic SRS',0,'NONE',0,'undefined','']);
  const definition = srs === 4326 ? 'GEOGCS[\"WGS 84\",DATUM[\"WGS_1984\",SPHEROID[\"WGS 84\",6378137,298.257223563]],PRIMEM[\"Greenwich\",0],UNIT[\"degree\",0.0174532925199433],AUTHORITY[\"EPSG\",\"4326\"]]' : srs === 3857 ? 'PROJCS[\"WGS 84 / Pseudo-Mercator\",GEOGCS[\"WGS 84\",DATUM[\"WGS_1984\",SPHEROID[\"WGS 84\",6378137,298.257223563]],PRIMEM[\"Greenwich\",0],UNIT[\"degree\",0.0174532925199433]],PROJECTION[\"Mercator_1SP\"],PARAMETER[\"central_meridian\",0],PARAMETER[\"scale_factor\",1],PARAMETER[\"false_easting\",0],PARAMETER[\"false_northing\",0],UNIT[\"metre\",1],AUTHORITY[\"EPSG\",\"3857\"]]' : 'undefined';
  db.run('INSERT INTO gpkg_spatial_ref_sys VALUES (?,?,?,?,?,?)',[`EPSG:${srs}`,srs,'EPSG',srs,definition,'']);
  db.run('CREATE TABLE gpkg_contents (table_name TEXT NOT NULL PRIMARY KEY,data_type TEXT NOT NULL,identifier TEXT UNIQUE,description TEXT DEFAULT \'\',last_change DATETIME NOT NULL,min_x DOUBLE,min_y DOUBLE,max_x DOUBLE,max_y DOUBLE,srs_id INTEGER)');
  db.run('CREATE TABLE gpkg_geometry_columns (table_name TEXT NOT NULL,column_name TEXT NOT NULL,geometry_type_name TEXT NOT NULL,srs_id INTEGER NOT NULL,z TINYINT NOT NULL,m TINYINT NOT NULL,PRIMARY KEY(table_name,column_name))');
  const sqlCols = cols.map(c => `${quote(c.key)} ${c.type}`);
  db.run(`CREATE TABLE ${quote(layer)} (fid INTEGER PRIMARY KEY AUTOINCREMENT, geom BLOB${sqlCols.length ? ','+sqlCols.join(',') : ''})`);
  db.run('INSERT INTO gpkg_contents (table_name,data_type,identifier,last_change,srs_id) VALUES (?,?,?,?,?)',[layer,'features',layer,new Date().toISOString().replace('T',' ').replace('Z',''),srs]);
  db.run('INSERT INTO gpkg_geometry_columns VALUES (?,?,?,?,?,?)',[layer,'geom',geom.toUpperCase(),srs,0,0]);
  const stmt = db.prepare(`INSERT INTO ${quote(layer)} (geom${cols.map(c=>','+quote(c.key)).join('')}) VALUES (${['?'].concat(cols.map(()=>'?')).join(',')})`);
  for (const f of data.features) { stmt.run([f.geometry ? gpkgGeom(f.geometry,srs) : null, ...cols.map(c => { const v=f.properties?.[c.key]; return typeof v === 'boolean' ? Number(v) : v == null ? null : typeof v === 'object' ? JSON.stringify(v) : v; })]); }
  stmt.free(); const out = db.export(); db.close(); return out;
}

// ESRI Shapefile binary codec. Attribute data is written as dBase III (.dbf).
function shapeType(type) { return ({Point:1,MultiPoint:8,LineString:3,MultiLineString:3,Polygon:5,MultiPolygon:5})[type] ?? 0; }
function writeShapeRecord(g) {
  if (!g) return new Uint8Array(4);
  const type=shapeType(g.type); if (!type) throw new Error(`Shapefile does not support ${g.type}`);
  const coords = g.type==='Point' ? [g.coordinates] : g.type==='MultiPoint' ? g.coordinates : g.type==='LineString' ? g.coordinates : g.type==='MultiLineString' ? g.coordinates.flat() : g.type==='Polygon' ? g.coordinates.flat() : g.coordinates.flat(2);
  const parts = g.type==='LineString' || g.type==='Polygon' ? [g.coordinates] : g.type==='MultiLineString' ? g.coordinates : g.type==='MultiPolygon' ? g.coordinates.flat() : [];
  const n=coords.length, np=parts.length, head=type===1?20:type===8?40+16*n:44+4*np+16*n, out=new Uint8Array(head), v=new DataView(out.buffer); v.setInt32(0,type,true);
  let p=4;
  if(type===1){v.setFloat64(p,coords[0][0],true);v.setFloat64(p+8,coords[0][1],true);return out;}
  const xs=coords.map(c=>c[0]),ys=coords.map(c=>c[1]); const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]; box.forEach((x,i)=>v.setFloat64(p+i*8,x,true)); p+=32;
  if(type===8){v.setInt32(p,n,true);p+=4;} else {v.setInt32(p,np,true);v.setInt32(p+4,n,true);p+=8;let ix=0;for(const part of parts){v.setInt32(p,ix,true);p+=4;ix+=part.length;}}
  for(const c of coords){v.setFloat64(p,c[0],true);v.setFloat64(p+8,c[1],true);p+=16;} return out;
}
function parseShapeRecord(b) {
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),t=v.getInt32(0,true); if(t===0)return null;
  const xy=p=>[v.getFloat64(p,true),v.getFloat64(p+8,true)];
  if(t===1)return {type:'Point',coordinates:xy(4)};
  if(t===8){const n=v.getInt32(36,true);return {type:'MultiPoint',coordinates:Array.from({length:n},(_,i)=>xy(40+i*16))};}
  if(![3,5].includes(t))throw new Error(`Unsupported Shapefile shape type ${t}`);
  const np=v.getInt32(36,true),n=v.getInt32(40,true),starts=Array.from({length:np},(_,i)=>v.getInt32(44+i*4,true)),p=44+np*4,coords=Array.from({length:n},(_,i)=>xy(p+i*16));
  const parts=starts.map((s,i)=>coords.slice(s,starts[i+1]??n));
  if(t===3)return parts.length===1?{type:'LineString',coordinates:parts[0]}:{type:'MultiLineString',coordinates:parts};
  return parts.length===1?{type:'Polygon',coordinates:parts}:{type:'Polygon',coordinates:parts};
}
function shpFiles(data, crs='EPSG:4326') {
  if (data.features.some(f => f.geometry?.type === 'MultiPolygon' || f.geometry?.type === 'GeometryCollection')) throw new Error('Shapefile writer currently supports Point, MultiPoint, LineString, MultiLineString, and Polygon geometries');
  const types=data.features.map(f=>shapeType(f.geometry?.type)); const type=types.find(Boolean)??0;
  if(types.some(t=>t!==0&&t!==type))throw new Error('Shapefile requires a single geometry family per file');
  const records=data.features.map(f=>writeShapeRecord(f.geometry));
  const all=data.features.flatMap(f=>{const g=f.geometry;if(!g)return[];return g.type==='Point'?[g.coordinates]:g.type==='MultiPoint'?g.coordinates:g.type==='LineString'?g.coordinates:g.type==='MultiLineString'?g.coordinates.flat():g.type==='Polygon'?g.coordinates.flat():g.coordinates.flat(2);});
  const xs=all.map(c=>c[0]),ys=all.map(c=>c[1]),box=all.length?[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]:[0,0,0,0];
  const header=(length,shape)=>{const b=new Uint8Array(length),v=new DataView(b.buffer);v.setInt32(0,9994,false);v.setInt32(24,length/2,false);v.setInt32(28,1000,true);v.setInt32(32,shape,true);box.forEach((x,i)=>v.setFloat64(36+i*8,x,true));return b;};
  let shpLen=100; for(const r of records)shpLen+=8+r.length; const shp=header(shpLen,type),shpv=new DataView(shp.buffer);let off=100;
  records.forEach((r,i)=>{shpv.setInt32(off,i+1,false);shpv.setInt32(off+4,r.length/2,false);shp.set(r,off+8);off+=8+r.length;});
  const shxLen=100+records.length*8,shx=header(shxLen,type),shxv=new DataView(shx.buffer);off=100;let shpOff=50;
  records.forEach((r,i)=>{shxv.setInt32(off,shpOff,false);shxv.setInt32(off+4,r.length/2,false);off+=8;shpOff+=4+r.length/2;});
  const dbf=writeDbf(data.features), prj=crsWkt(crs);
  return {shp,shx,dbf,prj:enc.encode(prj),cpg:enc.encode('UTF-8')};
}
function crsWkt(crs) { const id=String(crs).toUpperCase(); if(id==='EPSG:4326')return 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433],AUTHORITY["EPSG","4326"]]'; if(id==='EPSG:3857')return 'PROJCS["WGS 84 / Pseudo-Mercator",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Mercator_1SP"],PARAMETER["central_meridian",0],PARAMETER["scale_factor",1],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1],AUTHORITY["EPSG","3857"]]'; return String(crs); }
function writeDbf(features) {
  const keys=[...new Set(features.flatMap(f=>Object.keys(f.properties??{})))];
  const fields=keys.map(name=>{const vals=features.map(f=>f.properties?.[name]).filter(v=>v!=null);const numeric=vals.length&&vals.every(v=>typeof v==='number');return {name:name.slice(0,10),type:numeric?'N':'C',width:numeric?20:Math.min(254,Math.max(1,...vals.map(v=>String(v).length))),dec:numeric&&vals.some(v=>!Number.isInteger(v))?8:0,key:name};});
  const headLen=32+fields.length*32+1,recLen=1+fields.reduce((n,f)=>n+f.width,0),out=new Uint8Array(headLen+features.length*recLen+1),v=new DataView(out.buffer),now=new Date();
  out[0]=3;out[1]=now.getFullYear()-1900;out[2]=now.getMonth()+1;out[3]=now.getDate();v.setUint32(4,features.length,true);v.setUint16(8,headLen,true);v.setUint16(10,recLen,true);
  let p=32;for(const f of fields){out.set(enc.encode(f.name).slice(0,10),p);out[p+11]=f.type.charCodeAt(0);out[p+16]=f.width;out[p+17]=f.dec;p+=32;}out[p]=13;p++;
  for(const feature of features){out[p++]=32;for(const f of fields){let s=feature.properties?.[f.key];s=s==null?'':f.type==='N'?Number(s).toFixed(f.dec):String(s);const b=enc.encode(s).slice(0,f.width),start=p+(f.type==='N'?f.width-b.length:0);out.fill(32,p,p+f.width);out.set(b,start);p+=f.width;}}out[p]=26;return out;
}
function parseDbf(bytes) {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=v.getUint32(4,true),head=v.getUint16(8,true),rec=v.getUint16(10,true),fields=[];
  for(let p=32;p<head-1;p+=32){let end=p;while(end<p+11&&bytes[end])end++;fields.push({name:dec.decode(bytes.slice(p,end)),type:String.fromCharCode(bytes[p+11]),width:bytes[p+16],dec:bytes[p+17]});}
  return Array.from({length:count},(_,i)=>{let p=head+i*rec+1,obj={};for(const f of fields){const s=dec.decode(bytes.slice(p,p+f.width)).replace(/\0/g,'').trim();p+=f.width;obj[f.name]=!s?null:f.type==='N'||f.type==='F'?Number(s):s;}return obj;});
}
function parseShp(shp, dbf= new Uint8Array(), prj='') {
  const v=new DataView(shp.buffer,shp.byteOffset,shp.byteLength),features=[],attrs=dbf.length?parseDbf(dbf):[];let p=100;
  while(p+8<=shp.length){const len=v.getInt32(p+4,false)*2;const geom=parseShapeRecord(shp.slice(p+8,p+8+len));features.push({type:'Feature',id:features.length+1,geometry:geom,properties:attrs[features.length]??{}});p+=8+len;}
  const epsg=prj.includes('WGS_1984')||prj.includes('WGS 84')?'EPSG:4326':prj||null;
  return {type:'FeatureCollection',features,crs:epsg,driver:'ESRI Shapefile'};
}
async function readShapefile(source, options={}) {
  if (typeof source==='string') {
    if(!isNode)throw new TypeError('Browser Shapefile reads accept a .shp/.dbf/.prj file object map or ZIP bytes');
    const fs=await import('node:fs/promises'), base=source.slice(0,-4), shp=await fs.readFile(source);let dbf=new Uint8Array(),prj='';
    try{dbf=new Uint8Array(await fs.readFile(base+'.dbf'));}catch{} try{prj=await fs.readFile(base+'.prj','utf8');}catch{}
    return parseShp(new Uint8Array(shp),dbf,prj);
  }
  if(source && typeof source==='object' && !(source instanceof Uint8Array) && !(source instanceof ArrayBuffer)) {
    const shp=bytesOf(source.shp),dbf=source.dbf?bytesOf(source.dbf):new Uint8Array(),prj=source.prj?typeof source.prj==='string'?source.prj:dec.decode(bytesOf(source.prj)):'';return parseShp(shp,dbf,prj);
  }
  throw new TypeError('Shapefile input must be a path or an object containing .shp, .dbf, and optional .prj bytes');
}
async function writeShapefile(target,data,options={}) {
  const files=shpFiles(data,options.crs??'EPSG:4326');
  if(typeof target==='string'){
    if(!isNode)return files;
    const fs=await import('node:fs/promises'),base=target.slice(0,-4);for(const [ext,key] of [['.shp','shp'],['.shx','shx'],['.dbf','dbf'],['.prj','prj'],['.cpg','cpg']])await fs.writeFile(base+ext,files[key]);
    return {path:target,driver:'ESRI Shapefile',featureCount:data.features.length,files:Object.keys(files)};
  }
  return files;
}

/** Read .gpkg or .shp. Node accepts a path; browsers accept bytes/Blob (GPKG) or a component-file object (SHP). */
export async function readVector(source, options={}) {
  const ext=typeof source==='string'?extOf(source):options.format==='gpkg'?'.gpkg':'.shp';
  if(ext==='.gpkg')return readGpkg(await inputBytes(source),options);
  return readShapefile(source,options);
}
/** Write GeoJSON FeatureCollection to .gpkg or .shp. Browser callers receive bytes/file-part objects. */
export async function writeVector(target,data,options={}) {
  assertCollection(data);const ext=typeof target==='string'?extOf(target):options.format==='gpkg'?'.gpkg':'.shp';
  if(ext==='.gpkg')return outputBytes(target,await writeGpkg(data,options));
  return writeShapefile(target,data,options);
}
/** List feature layers in a GeoPackage. Accepts a Node path or SQLite database bytes. */
export async function listVectorLayers(source) {
  if (typeof source === 'string' && extOf(source) !== '.gpkg') throw new TypeError('listVectorLayers requires a .gpkg file');
  const SQL=await initSqlJs(),db=new SQL.Database(await inputBytes(source));
  try{return (db.exec("SELECT table_name, 'GPKG' AS driver FROM gpkg_contents WHERE data_type='features' ORDER BY table_name")[0]?.values??[]).map(([name,driver])=>({name,driver}));}finally{db.close();}
}
