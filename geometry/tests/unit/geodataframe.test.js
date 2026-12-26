import test from 'node:test';
import assert from 'node:assert/strict';
import { GeoDataFrame, pointsFromXY } from '../../src/geodataframe.js';
const point=(x,y)=>({type:'Point',coordinates:[x,y]});
test('GeoDataFrame tracks active geometry, bounds, and GeoJSON',()=>{
 const g=new GeoDataFrame([{id:1,geometry:point(2,3)},{id:2,geometry:point(8,9)}],{crs:'EPSG:4326'});
 assert.deepEqual(g.total_bounds,[2,3,8,9]); assert.equal(g.geometry.at(0).type,'Point');
 assert.equal(JSON.parse(g.toGeoJSON()).features.length,2);
});
test('spatial index, bbox selection, and spatial join',()=>{
 const a=new GeoDataFrame([{id:1,geometry:point(0,0)},{id:2,geometry:point(5,5)}],{crs:'EPSG:4326'});
 const b=new GeoDataFrame([{zone:'a',geometry:point(0,0)}],{crs:'EPSG:4326'});
 assert.deepEqual(a.cx(-1,-1,1,1).toRecords().map(x=>x.id),[1]);
 assert.equal(a.sjoin(b).length,1); assert.equal(a.has_sindex,true);
});
test('CRS transformation and mismatch protection',()=>{
 const g=new GeoDataFrame([{geometry:point(4,50)}],{crs:'EPSG:4326'});
 assert.equal(g.to_crs('EPSG:3857').crs,'EPSG:3857');
 assert.throws(()=>g.sjoin(new GeoDataFrame([{geometry:point(1,1)}],{crs:'EPSG:3857'})),/CRS mismatch/);
});
test('pointsFromXY creates a GeoSeries',()=>assert.equal(pointsFromXY([1],[2]).at(0).type,'Point'));
