import departments from './departments.json' with {type:'json'};
import {geoServer,mapUrl} from './maps.js';
import {classify} from './zones.js';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
async function query(layer,fields,filter,count=51) {
  const u=new URL(geoServer+'/wfs');
  u.search=new URLSearchParams({service:'WFS',version:'1.0.0',request:'GetFeature',typeName:layer,propertyName:fields,CQL_FILTER:filter,outputFormat:'application/json',srsName:'EPSG:4326',maxFeatures:count});
  const r=await fetch(u,{signal:AbortSignal.timeout(22000)});
  if(!r.ok)throw Error('wfs');
  const data=await r.json();
  if(!Array.isArray(data.features)||data.type!=='FeatureCollection')throw Error('wfs');
  return data;
}
const fields='NOMENCLATU,ZONA,the_geom';
function parcel(f,dep) {
  return {type:'Feature',geometry:f.geometry,properties:{nc:String(f.properties.NOMENCLATU??''),zona:classify(f.properties.ZONA),departamento:departments[dep].name}};
}
const drawable=f=>f.geometry&&['Polygon','MultiPolygon'].includes(f.geometry.type);
function parcelResults(data,code) {
  const items=data.features.filter(drawable).slice(0,50).map(f=>parcel(f,code));
  return {items,more:data.features.length>50||Number(data.numberMatched)>data.features.length};
}
async function lookup(nc) {
  const code=nc.slice(0,2);
  if(!/^\d{16}(\d{5})?$/.test(nc)||!departments[code])return json({error:'Revisá la nomenclatura y el código departamental.'},400);
  const formatted=[nc.slice(0,2),nc.slice(2,4),nc.slice(4,6),nc.slice(6,10),nc.slice(10,16),nc.slice(16,20),nc.slice(20)].filter(Boolean).join('-');
  const layer=departments[code].layer;
  if(nc.length===21){
    const exact=await query(layer,fields,`NOMENCLATU='${nc}' OR NOMENCLATU='${formatted}'`);
    if(exact.features.some(drawable))return json({...parcelResults(exact,code),match:'exacta'});
  }
  const prefix=nc.slice(0,16), dashed=formatted.split('-').slice(0,5).join('-');
  const matches=await query(layer,fields,`NOMENCLATU LIKE '${prefix}%' OR NOMENCLATU LIKE '${dashed}%'`);
  return json({...parcelResults(matches,code),match:'matriz'});
}
async function point(x,y) {
  if(!inRange(x,-71.5,-66)||!inRange(y,-37.8,-31.5))return json({error:'El punto está fuera de Mendoza.'},400);
  const filter=`INTERSECTS(the_geom,SRID=4326;POINT(${x} ${y}))`;
  const dep=await query('geonode:DEPARTAMENTOS_4326','CODIGO_DEP',filter,20);
  const codes=[...new Set(dep.features.map(f=>String(f.properties.CODIGO_DEP).padStart(2,'0')))].filter(k=>departments[k]);
  const all=await Promise.all(codes.map(async code=>parcelResults(await query(departments[code].layer,fields,filter),code)));
  return json({items:all.flatMap(v=>v.items),more:all.some(v=>v.more),match:'punto'});
}
async function address(q) {
  if(q.length<3||q.length>150)return json({error:'Escribí una dirección con calle y altura.'},400);
  const u=new URL('https://apis.datos.gob.ar/georef/api/direcciones');
  u.search=new URLSearchParams({direccion:q,provincia:'50',max:8});
  const r=await fetch(u,{signal:AbortSignal.timeout(14000)});
  if(!r.ok)throw Error('address');
  const data=await r.json();
  return json({items:(data.direcciones??[]).filter(o=>Number.isFinite(o.ubicacion?.lon)&&Number.isFinite(o.ubicacion?.lat)).map(o=>({label:o.nomenclatura,x:o.ubicacion.lon,y:o.ubicacion.lat}))});
}
async function raster(p) {
  const c=p.get('d'),b=(p.get('b')??'').split(',').map(Number),w=Number(p.get('w')),h=Number(p.get('h'));
  if(!Object.hasOwn(departments,c)||b.length!==4||!b.every(Number.isFinite)||b[0]>=b[2]||b[1]>=b[3]||b[0]<-8300000||b[2]>-6900000||b[1]<-4850000||b[3]>-3400000||![w,h].every(n=>Number.isInteger(n)&&inRange(n,1,1600)))return json({error:'Vista inválida.'},400);
  const r=await fetch(mapUrl(c,b,w,h,p.get('detail')==='1'),{signal:AbortSignal.timeout(30000),cf:{cacheEverything:true,cacheTtl:86400}});
  if(!r.ok||!r.headers.get('Content-Type')?.startsWith('image/png'))throw Error('map');
  return new Response(r.body,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
}
export async function handle(request){
  const u=new URL(request.url),p=u.searchParams;
  if(request.method!=='GET')return json({error:'Método inválido.'},405);
  try {
    switch(u.pathname){
      case '/api/nc':return await lookup(p.get('nc')??'');
      case '/api/punto':return await point(parseFloatStrict(p.get('x')),parseFloatStrict(p.get('y')));
      case '/api/direccion':return await address((p.get('q')??'').trim());
      case '/api/mapa':return await raster(p);
      default:return json({error:'Ruta inexistente.'},404);
    }
  } catch {return json({error:'La consulta no respondió. Podés reintentar.'},503);}
}
function parseFloatStrict(s){return s&&s.trim()?Number(s):NaN;}
export default {fetch(request,env){return new URL(request.url).pathname.startsWith('/api/')?handle(request):env.ASSETS.fetch(request);}};
