import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,zones} from '../server/zones.js';
import {coordinatePair,positional} from '../web/location.js';
import {handle} from '../server/worker.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
test('Las cuatro clases y los valores vacíos conservan su significado',()=>{
 for(const [i,value] of ['ZONA URBANA','ZONA RURAL','ZONA INTERFAZ','RURAL NO IRRIGADO',null].entries())assert.equal(classify(value),zones[i].label);
 assert.equal(classify('ZONA SECANA'),'Secano');
});
test('Coordenadas decimales, orden alternativo, coma decimal y URL de Maps',()=>{
 for(const value of ['-32.9, -68.8','-68.8 -32.9','-32,9; -68,8','https://maps.google.com/?q=-32.9,-68.8'])assert.deepEqual(coordinatePair(value),[-32.9,-68.8]);
 assert.equal(coordinatePair('0,0'),null);assert.equal(positional('010108000700000100008'),null);
});
test('Consulta por NC exacta conserva ceros y entrega sólo atributos del visor',async t=>{
 t.mock.method(globalThis,'fetch',async u=>{
  assert.match(new URL(u).searchParams.get('CQL_FILTER'),/010108000700000100008/);
  return Response.json({type:'FeatureCollection',features:[{geometry:{type:'Polygon',coordinates:[]},properties:{NOMENCLATU:'010108000700000100008',ZONA:'ZONA URBANA',otro:'descartar'}}]});
 });
 const r=await handle(new Request('https://visor.test/api/nc?nc=010108000700000100008'));
 const j=await r.json();assert.equal(r.status,200);assert.equal(j.match,'exacta');assert.deepEqual(Object.keys(j.items[0].properties).sort(),['departamento','nc','zona']);
});
test('Una matriz ambigua conserva todas las gráficas',async t=>{
 const rows=['00001','00002'].map(s=>({geometry:{type:'MultiPolygon',coordinates:[]},properties:{NOMENCLATU:'0101080007000001'+s,ZONA:'ZONA URBANA'}}));
 t.mock.method(globalThis,'fetch',async()=>Response.json({type:'FeatureCollection',features:rows}));
 const r=await handle(new Request('https://visor.test/api/nc?nc=0101080007000001'));const j=await r.json();assert.equal(j.match,'matriz');assert.equal(j.items.length,2);
});
test('El conjunto provincial contiene las cuatro clases y sólo geometrías representables',()=>{
 const t=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/provincia.topo.gz',import.meta.url))));
 const geoms=t.objects.zones.geometries;assert.equal(geoms.length,1409);assert.deepEqual(new Set(geoms.map(g=>g.properties.z)),new Set(zones.slice(0,4).map(z=>z.label)));
});
