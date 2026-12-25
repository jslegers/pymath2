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
