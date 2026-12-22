import test from 'node:test';
import assert from 'node:assert/strict';
import {positional} from '../web/location.js';

const nc='152483202627889600001';
const {lookup}=globalThis.IdecamNC;
test('La matriz y la unidad ubican el mismo punto en Tunuyán',()=>{
 const [lat,lon]=positional(nc);
 assert.ok(Math.abs(lat+33.633915094)<1e-7 && Math.abs(lon+69.181055734)<1e-7);
 assert.deepEqual(positional(nc.slice(0,16)),[lat,lon]);
 assert.deepEqual(positional('15-2483202-6278896-00001'),[lat,lon]);
 assert.equal(positional('010108000700000100008'),null);
 assert.equal(positional('1524832026278896x'),null);
 assert.equal(positional('0124832026278896'),null);
});
test('Una consulta completa sin gráfica cubre toda la provincia',async t=>{
 const names=new Set();
 t.mock.method(globalThis,'fetch',async url=>{
  const q=new URL(url).searchParams;
  assert.equal(q.has('bbox'),false);
  q.get('typeName').split(',').forEach(n=>names.add(n));
  return Response.json({features:[]});
 });
 const r=await lookup(nc);
 assert.equal(names.size,18);assert.equal(r.status,'missing');
 assert.deepEqual(r.point,positional(nc).reverse());
});
test('Un WFS caído conserva el punto y avisa que la consulta quedó incompleta',async t=>{
 t.mock.method(globalThis,'fetch',async url=>url.includes('CAPITAL')?new Response(null,{status:503}):Response.json({features:[]}));
 const r=await lookup(nc);
 assert.equal(r.status,'incomplete');assert.deepEqual(r.failed,['Capital']);
 assert.deepEqual(r.point,positional(nc).reverse());assert.equal(r.features.length,0);
});
test('La caída total no induce posición en una NC tradicional',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('sin conexión');});
 const r=await lookup('010108000700000100008');
 assert.equal(r.status,'incomplete');assert.equal(r.failed.length,18);assert.equal(r.point,null);
});
