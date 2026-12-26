import test from 'node:test';
import assert from 'node:assert/strict';
import { readVector, writeVector } from '@pymath/geometry/vector-io';

const sample = { type:'FeatureCollection', features:[
  {type:'Feature',id:'a',geometry:{type:'Point',coordinates:[4.35,50.85]},properties:{name:'Brussels',population:1200000}},
  {type:'Feature',id:'b',geometry:{type:'Point',coordinates:[4.4,51]},properties:{name:'Antwerp',population:530000}},
]};

test('Shapefile components round-trip in pure JavaScript', async () => {
  const files = await writeVector({format:'shp'}, sample, {crs:'EPSG:4326'});
  assert.ok(files.shp instanceof Uint8Array); assert.ok(files.shx instanceof Uint8Array); assert.ok(files.dbf instanceof Uint8Array);
  const result = await readVector({shp:files.shp,shx:files.shx,dbf:files.dbf,prj:files.prj});
  assert.equal(result.driver,'ESRI Shapefile'); assert.equal(result.features.length,2);
  assert.deepEqual(result.features[0].geometry.coordinates,[4.35,50.85]);
  assert.equal(result.features[1].properties.name,'Antwerp');
});

test('Shapefile supports polyline and polygon geometry', async () => {
  for (const geometry of [
    {type:'LineString',coordinates:[[0,0],[1,1],[2,1]]},
    {type:'Polygon',coordinates:[[[0,0],[2,0],[2,2],[0,2],[0,0]]]},
  ]) {
    const files=await writeVector({format:'shp'},{type:'FeatureCollection',features:[{type:'Feature',geometry,properties:{id:7}}]});
    const result=await readVector({shp:files.shp,dbf:files.dbf});
    assert.equal(result.features[0].geometry.type,geometry.type);
    assert.deepEqual(result.features[0].geometry.coordinates,geometry.coordinates);
  }
});

test('vector I/O validates inputs and extension without invoking external runtimes', async () => {
  await assert.rejects(()=>writeVector({format:'shp'}, {}, {}),/FeatureCollection/);
  await assert.rejects(()=>readVector('cities.geojson'),/Only \.gpkg and \.shp/);
});

test('GeoPackage round-trips attributes, null geometries, and layer metadata', async () => {
  const data = { type:'FeatureCollection', features:[
    {type:'Feature',id:1,geometry:{type:'Point',coordinates:[4,50]},properties:{name:'Ghent',population:265000,capital:false,extra:{region:'Flanders'}}},
    {type:'Feature',id:2,geometry:null,properties:{name:'Unknown',population:null,capital:true}},
  ]};
  const bytes = await writeVector({}, data, {format:'gpkg',layer:'places',crs:'EPSG:4326'});
  assert.ok(bytes instanceof Uint8Array);
  const layers = await (await import('@pymath/geometry/vector-io')).listVectorLayers(bytes);
  assert.deepEqual(layers, [{name:'places',driver:'GPKG'}]);
  const result = await readVector(bytes, {format:'gpkg'});
  assert.equal(result.driver,'GPKG');
  assert.equal(result.layer,'places');
  assert.equal(result.features.length,2);
  assert.deepEqual(result.features[0].geometry.coordinates,[4,50]);
  assert.equal(result.features[0].properties.capital,0);
  assert.deepEqual(JSON.parse(result.features[0].properties.extra),{region:'Flanders'});
  assert.equal(result.features[1].geometry,null);
});

test('GeoPackage supports common geometry collections and projected CRS', async () => {
  const geometries = [
    {type:'MultiPoint',coordinates:[[0,0],[1,1]]},
    {type:'MultiLineString',coordinates:[[[0,0],[1,1]],[[2,2],[3,3]]]},
    {type:'MultiPolygon',coordinates:[[[[0,0],[1,0],[1,1],[0,0]]]]},
    {type:'GeometryCollection',geometries:[{type:'Point',coordinates:[2,3]},{type:'LineString',coordinates:[[0,0],[1,1]]}]},
  ];
  for (const geometry of geometries) {
    const data={type:'FeatureCollection',features:[{type:'Feature',geometry,properties:{kind:geometry.type}}]};
    const bytes=await writeVector({},data,{format:'gpkg',crs:'EPSG:3857'});
    const result=await readVector(bytes,{format:'gpkg'});
    assert.equal(result.crs,'EPSG:3857');
    assert.equal(result.features[0].geometry.type,geometry.type);
  }
});

test('GeoPackage rejects unsupported CRS, reserved columns, and malformed input', async () => {
  await assert.rejects(()=>writeVector({},sample,{format:'gpkg',crs:'EPSG:32631'}),/built-in CRS definitions/);
  await assert.rejects(()=>writeVector({}, {type:'FeatureCollection',features:[{type:'Feature',geometry:null,properties:{FID:1}}]}, {format:'gpkg'}),/reserved/);
  await assert.rejects(()=>readVector(new Uint8Array([1,2,3]),{format:'gpkg'}));
  await assert.rejects(()=>readVector(new Uint8Array([1,2,3]),{format:'shp'}));
});

test('Shapefile handles file objects, null geometries, and missing attributes', async () => {
  const data={type:'FeatureCollection',features:[
    {type:'Feature',geometry:{type:'MultiPoint',coordinates:[[1,2],[3,4]]},properties:{label:'pair'}},
    {type:'Feature',geometry:null,properties:{}},
  ]};
  const files=await writeVector({format:'shp'},data);
  const result=await readVector({shp:files.shp,dbf:files.dbf,prj:files.prj});
  assert.equal(result.features.length,2);
  assert.equal(result.features[0].geometry.type,'MultiPoint');
  assert.equal(result.features[1].geometry,null);
  assert.deepEqual(result.features[1].properties,{label:null});
  await assert.rejects(()=>readVector({dbf:files.dbf}),/Expected Uint8Array/);
});

test('Shapefile validates geometry families, dimensionality, and unsupported types', async () => {
  const fc=geometry=>({type:'FeatureCollection',features:[{type:'Feature',geometry,properties:{}}]});
  await assert.rejects(()=>writeVector({format:'shp'},fc({type:'GeometryCollection',geometries:[]})),/currently supports/);
  await assert.rejects(()=>writeVector({format:'shp'},{type:'FeatureCollection',features:[
    {type:'Feature',geometry:{type:'Point',coordinates:[0,0]},properties:{}},
    {type:'Feature',geometry:{type:'LineString',coordinates:[[0,0],[1,1]]},properties:{}},
  ]}),/single geometry family/);

});

test('Shapefile path APIs write and read component files', async () => {
  const fs=await import('node:fs/promises');
  const os=await import('node:os');
  const path=await import('node:path');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pymath-vector-'));
  const file=path.join(dir,'sample.shp');
  try {
    const written=await writeVector(file,sample,{crs:'EPSG:4326'});
    assert.equal(written.driver,'ESRI Shapefile');
    const read=await readVector(file);
    assert.equal(read.features.length,2);
    assert.equal(read.crs,'EPSG:4326');
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
});
