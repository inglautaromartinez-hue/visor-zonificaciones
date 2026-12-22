import L from 'leaflet';
import {satelliteLayer} from './satellite.js';
import 'leaflet/dist/leaflet.css';
import './style.css';
import {feature} from 'topojson-client';
import {zones,classify} from '../server/zones.js';
import {inside,clean,coordinatePair,positional} from './location.js';
import places from './places.json';
import boundaries from './departments.json';
import catalog from './coverage.json';
const el=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;};
const colors=new Map(zones.map(z=>[z.label,z.provincial]));
for(const z of zones){
 const row=el('legend').insertRow();row.insertCell().textContent=z.label;
 for(const color of [z.provincial,z.atm]){const chip=make('span','','swatch');chip.style.background=color;row.insertCell().append(chip);}
}
const map=L.map('map',{attributionControl:true,zoomControl:false,preferCanvas:true,minZoom:6,maxZoom:20,maxBounds:[[-38.25,-72],[-31,-65.4]],maxBoundsViscosity:.9}).setView([-32.985,-68.725],10);
const whole=L.latLngBounds([[-37.59,-70.63],[-31.96,-66.45]]);
for(const [name,z] of Object.entries({province:380,atmRaster:395,departments:410,labels:420,selection:450})){
 const pane=map.createPane(name);pane.style.zIndex=z;pane.style.pointerEvents='none';
}
L.geoJSON(boundaries,{pane:'departments',interactive:false,style:{color:'#7c9084',weight:1.1,dashArray:'4 5',opacity:.7,fill:false}}).addTo(map);
const labels=L.layerGroup();
const centers=['Mendoza','San Rafael','Malargüe','General Alvear','Tunuyán','San Martín','Lavalle','La Paz','Uspallata','Santa Rosa','Tupungato','San Carlos','Rivadavia','Maipú','Godoy Cruz','Luján de Cuyo','Junín','Las Heras','Guaymallén'];
function labelPlaces(){
 labels.clearLayers();const occupied=[];
 const ordered=places.map(p=>({p,rank:centers.findIndex(s=>clean(s)===clean(p[0]))})).sort((a,b)=>(a.rank<0?100:a.rank)-(b.rank<0?100:b.rank));
 for(const {p,rank} of ordered){
  if(rank<0&&map.getZoom()<11)continue;
  if(!map.getBounds().contains([p[2],p[3]]))continue;
  const a=map.latLngToContainerPoint([p[2],p[3]]),w=p[0].length*7+14;
  if(occupied.some(([x,y,width])=>Math.abs(a.y-y)<23&&a.x<x+width+8&&x<a.x+w+8))continue;
  occupied.push([a.x,a.y,w]);
  L.marker([p[2],p[3]],{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'place',html:make('span',p[0]),iconSize:[w,16],iconAnchor:[3,7]})}).addTo(labels);
 }
}
map.on('moveend',labelPlaces);labelPlaces();
L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
el('plus').onclick=()=>map.zoomIn();el('minus').onclick=()=>map.zoomOut();el('extent').onclick=()=>map.fitBounds(whole,{padding:[12,12]});
const info=new Map();
function status(k,message,retry){
 if(message)info.set(k,{message,retry});else info.delete(k);
 const box=el('map-info');box.replaceChildren();box.hidden=!info.size;
 for(const {message,retry} of info.values()){
  const line=make('div',message);if(retry){const btn=make('button','Reintentar','small');btn.onclick=retry;line.append(' ',btn);}box.append(line);
 }
}
map.attributionControl.setPrefix(false);
const baseMaps = {
 satelite: satelliteLayer(L,{
  maxNativeZoom:19, maxZoom:20, noWrap:true,
  attribution: '<a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener">Esri</a>, Vantor, Earthstar Geographics, GIS User Community'
 }),
 osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxNativeZoom: 19, maxZoom: 20, noWrap: true, referrerPolicy: 'origin',
  attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
 })
};
let activeBase;
function selectBase(name) {
 const layer = baseMaps[name];
 if (layer === activeBase) return;
 if (activeBase) activeBase.remove();
 activeBase = layer;
 status('base');
 layer.addTo(map);
 if (name === 'satelite') labels.addTo(map);
 else labels.remove();
}
for (const layer of Object.values(baseMaps)) {
 let failed = false;
 layer.on('loading', () => { failed = false; });
 layer.on('tileerror', () => { failed = true; });
 function checkBase(){
  if(layer!==activeBase||layer.isLoading())return;
  const quality=layer.coverage?.(map);
  if(quality==='missing'||failed)status('base',quality==='missing'?'Imagen satelital sin cobertura en parte de la vista. Podés elegir OpenStreetMap.':'Carga incompleta del mapa de base.',()=>layer.redraw());
  else status('base',quality==='enlarged'?'Imagen satelital ampliada. Se mantiene la escala del mapa.':'');
 }
 layer.on('load',checkBase);
 map.on('moveend',checkBase);
}
const basePicker = document.querySelector('.basemap');
basePicker.onchange = event => selectBase(event.target.value);
selectBase(basePicker.querySelector(':checked').value);
let province,provTask,zoneFeatures=[];
async function provinceOn(){
 if(!el('prov').checked){if(province)province.remove();status('prov');return;}
 if(province){province.addTo(map);return;}
 status('prov','Cargando zonificación provincial…');
 try{
  provTask??=(async()=>{
   const r=await fetch('/data/provincia.topo.gz');if(!r.ok)throw Error();
   const bytes=await r.arrayBuffer();
   const raw=new Uint8Array(bytes)[0]===31?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));
   const collection=feature(raw,raw.objects.zones);
   province=L.geoJSON(collection,{pane:'province',interactive:false,smoothFactor:.65,style:f=>({color:colors.get(f.properties.z),weight:1,opacity:.8,fillOpacity:.44})});
   zoneFeatures=province.getLayers().map(l=>({geom:l.feature.geometry,bounds:l.getBounds(),zone:l.feature.properties.z}));
  })();
  await provTask;if(el('prov').checked)province.addTo(map);status('prov');
 }catch{provTask=null;if(el('prov').checked)status('prov','No se pudo cargar la zonificación provincial.',provinceOn);}
}
el('prov').onchange=provinceOn;provinceOn();
const overview=L.imageOverlay('/data/atm.webp',[[-37.65,-71.1],[-31.85,-66.25]],{pane:'atmRaster',opacity:.61,interactive:false});
overview.on('error',()=>{if(el('atm').checked)status('atm','No se pudo cargar la vista general ATM.',refreshAtm);});
const detailImages=L.layerGroup().addTo(map);let frame=0,activeController,lastView,partial=false;
function dispose(){detailImages.eachLayer(l=>{if(l._url?.startsWith('blob:'))URL.revokeObjectURL(l._url);});detailImages.clearLayers();}
async function refreshAtm(){
 overview.remove();status('atm');
 if(!el('atm').checked){detailImages.remove();return;}
 const key=[map.getZoom(),map.getBounds().toBBoxString(),map.getSize().x,map.getSize().y].join('/');
 if(lastView===key&&!partial&&map.getZoom()>11){detailImages.addTo(map);return;}
 const id=++frame;activeController?.abort();dispose();lastView=key;partial=false;detailImages.addTo(map);
 if(map.getZoom()<=11){overview.addTo(map);return;}
 const controller=new AbortController();activeController=controller;
 const view=map.getBounds(), pixel=map.getSize(),ratio=Math.min(1.5,1500/Math.max(pixel.x,pixel.y));
 const jobs=Object.entries(catalog).flatMap(([d,b])=>{
  const clip=L.latLngBounds([Math.max(view.getSouth(),b[1]),Math.max(view.getWest(),b[0])],[Math.min(view.getNorth(),b[3]),Math.min(view.getEast(),b[2])]);
  if(!view.overlaps(L.latLngBounds([b[1],b[0]],[b[3],b[2]])))return [];
  const sw=L.CRS.EPSG3857.project(clip.getSouthWest()),ne=L.CRS.EPSG3857.project(clip.getNorthEast());
  const nwpx=map.project(clip.getNorthWest()),sepx=map.project(clip.getSouthEast());
  const params=new URLSearchParams({d,b:[sw.x,sw.y,ne.x,ne.y].map(n=>n.toFixed(2)).join(','),w:Math.max(1,Math.round((sepx.x-nwpx.x)*ratio)),h:Math.max(1,Math.round((sepx.y-nwpx.y)*ratio)),detail:map.getZoom()>=15?'1':'0'});
  return [{clip,url:'/api/mapa?'+params}];
 });
 if(!jobs.length)return;
 status('atm','Cargando parcelario ATM…');let errors=0;
 await Promise.all(jobs.map(async({clip,url})=>{
  try{const r=await fetch(url,{signal:controller.signal});if(!r.ok||!r.headers.get('content-type')?.includes('image/png'))throw Error();
   const blob=await r.blob();if(id!==frame)return;
   L.imageOverlay(URL.createObjectURL(blob),clip,{pane:'atmRaster',opacity:.65,interactive:false}).addTo(detailImages);
  }catch{if(id===frame)errors++;}
 }));
 if(id===frame)partial=Boolean(errors);
 if(id===frame&&el('atm').checked)status('atm',errors?'Carga incompleta del parcelario ATM.':'',errors?refreshAtm:null);
}
el('atm').onchange=refreshAtm;map.on('moveend',refreshAtm);
const selection=L.layerGroup().addTo(map);
let current=0,lookupController;
function start(){current++;lookupController?.abort();lookupController=new AbortController();el('results').replaceChildren();el('detail').hidden=true;selection.clearLayers();return current;}
function msg(text){el('results').replaceChildren(make('p',text,'msg'));}
function choice(text,fn){const btn=make('button',text,'choice');btn.type='button';btn.onclick=fn;el('results').append(btn);}
function marker(ll){L.circleMarker(ll,{pane:'selection',radius:6,color:'#fff',weight:2,fillColor:'#233e51',fillOpacity:1,interactive:false}).addTo(selection);}
function insideRing(x,y,ring){
 let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
 }return hit;
}
function provincialAt(ll){
 const matches=zoneFeatures.filter(({geom,bounds})=>bounds.contains(ll)&&(geom.type==='Polygon'?[geom.coordinates]:geom.coordinates).some(poly=>insideRing(ll.lng,ll.lat,poly[0])&&!poly.slice(1).some(r=>insideRing(ll.lng,ll.lat,r))));
 return [...new Set(matches.map(f=>f.zone))].join(' / ');
}
function selectParcel(f,point,focus){
 if(point&&f.properties.nc)el('query').value=f.properties.nc;
 if(location.hash.startsWith('#nc=')&&f.properties.nc)history.replaceState(null,'','#nc='+f.properties.nc);
 el('results').replaceChildren();selection.clearLayers();
 L.geoJSON(f,{pane:'selection',interactive:false,style:{fill:false,color:'#fff',weight:6}}).addTo(selection);
 const geom=L.geoJSON(f,{pane:'selection',interactive:false,style:{fill:false,color:'#253c52',weight:3}}).addTo(selection);
 if(point)marker(point);
 if(focus)map.fitBounds(geom.getBounds(),{padding:[25,25],maxZoom:18});
 const detail=el('detail');detail.hidden=false;detail.replaceChildren();
 const heading=make('div','','detail-top');const close=make('button','×');close.setAttribute('aria-label','Cerrar selección');close.onclick=start;
 heading.append(make('h2','Parcela seleccionada'),close);detail.append(heading);
 detail.append(make('p','NC '+(f.properties.nc||'sin dato')+' · '+f.properties.departamento));
 detail.append(make('p','ZONIFICACION ATM · '+f.properties.zona));
 if(point&&zoneFeatures.length)detail.append(make('p','ZONIFICACION PROVINCIAL en el punto · '+(provincialAt(L.latLng(point))||'Sin cobertura')));
}
function showMatches(data,point,focus){
 const items=data.items;
 if(items.length===1&&!data.more&&data.match!=='matriz'){selectParcel(items[0],point,focus);return;}
 if(!items.length){msg('No se encontró una parcela en esa ubicación.');return;}
 msg(data.match==='matriz'?'Coincidencias por los primeros 16 dígitos. Elegí una gráfica.':'Hay varias gráficas en el punto o para esa NC. Elegí una.');
 if(data.more)el('results').append(make('p','Se muestran hasta 50 coincidencias.','msg'));
 items.forEach((f,i)=>choice((i+1)+'. '+f.properties.nc+' · '+f.properties.zona,()=>selectParcel(f,point,true)));
}
async function api(route,params){
 const r=await fetch('/api/'+route+'?'+new URLSearchParams(params),{signal:lookupController.signal});
 const data=await r.json();if(!r.ok)throw Error(data.error||'No se pudo completar la consulta.');return data;
}
async function atPoint(ll,move){
 const id=start();const p=L.latLng(ll);
 if(globalThis.IdecamNC.normalize(el('query').value))el('query').value='';
 if(location.hash.startsWith('#nc='))history.replaceState(null,'',location.pathname+location.search);
 if(!inside([p.lat,p.lng])){msg('El punto está fuera de Mendoza.');return;}
 marker(p);if(move)map.setView(p,17);
 msg('Buscando parcelas en el punto…');
 try{const result=await api('punto',{x:p.lng,y:p.lat});if(id===current)showMatches(result,p,false);}
 catch(e){if(id===current){msg(e.message);choice('Reintentar consulta en el punto',()=>atPoint(p,false));}}
}
// El marcador posicional es solo una referencia. Nunca se consulta el polígono
// que lo contiene ni se le asigna una zona al punto.
function approximate(nc){
 const ll=positional(nc);
 if(!ll)return;
 L.circleMarker(ll,{pane:'selection',radius:8,weight:3,color:'#fff',fillColor:'#dc7000',fillOpacity:1,interactive:false}).addTo(selection);
 map.stop().setView(ll,18,{animate:false});
}
async function searchNC(nc,id){
 if(location.hash.startsWith('#nc='))history.replaceState(null,'','#nc='+nc);
 msg('Buscando nomenclatura en los 18 departamentos…');
 const result=await globalThis.IdecamNC.lookup(nc,{signal:lookupController.signal});
 if(id!==current)return;
 const items=result.features.map(({geometry,properties:p})=>({
  type:'Feature',geometry,properties:{nc:p.NOMENCLATU,zona:classify(p.ZONA),departamento:p.DEPARTAMEN||'Departamento sin dato'}
 }));
 function choose(f){
  el('query').value=f.properties.nc;
  selectParcel(f,null,true);
  if(result.failed.length)el('detail').append(make('p','Consulta incompleta. Se muestra únicamente la gráfica elegida.'));
 }
 if(result.status==='found'){choose(items[0]);return;}
 if(result.point&&result.status!=='multiple')approximate(nc);
 msg(result.title+'. '+result.message);
 if(result.failed.length)choice('Reintentar búsqueda',()=>el('search').requestSubmit());
 items.forEach((f,i)=>choice((i+1)+'. '+f.properties.nc+' · '+f.properties.zona,()=>choose(f)));
}
el('query').addEventListener('input',start);
map.on('click',e=>atPoint(e.latlng,false));
el('search').onsubmit=async e=>{
 e.preventDefault();const raw=el('query').value.trim(),id=start();if(!raw){msg('Ingresá una nomenclatura, coordenadas, una dirección o localidad.');return;}
 const nc=globalThis.IdecamNC.normalize(raw),isNC=Boolean(nc),ll=coordinatePair(raw);
 if(ll){await atPoint(ll,true);return;}
 if(!isNC&&(/^(https?:|[-\d.,;\s]+$)/i.test(raw))){msg('Usá una NC de 16 o 21 dígitos, o latitud y longitud de Mendoza. En Maps, copiá las coordenadas o la URL que las contiene.');return;}
 try{
  if(isNC){await searchNC(nc,id);return;}
  if(raw.length<3){msg('Escribí al menos tres caracteres.');return;}
  const q=clean(raw);
  const local=places.filter(p=>clean(p[0]).includes(q)||clean(p[0]+' '+p[1]).includes(q)).sort((a,b)=>Number(clean(b[0])===q)-Number(clean(a[0])===q)).slice(0,12);
  if(local.length){msg('Elegí la localidad.');local.forEach(p=>choice(p[0]+' · '+p[1],()=>{start();map.setView([p[2],p[3]],14);msg('Tocá una parcela para consultarla.');}));return;}
  msg('Buscando dirección…');const data=await api('direccion',{q:raw});if(id!==current)return;
  msg(data.items.length?'Elegí una dirección.':'Sin coincidencias. Probá con calle, altura y departamento.');data.items.forEach(p=>choice(p.label,()=>atPoint([p.y,p.x],true)));
 }catch(err){
  if(id!==current)return;
  if(isNC){
   approximate(nc);
   msg('Consulta incompleta. '+(positional(nc)?'Ubicación aproximada según la NC. ':'')+'No se pudo verificar el parcelario.');
  }else msg(err.message);
  choice('Reintentar búsqueda',()=>el('search').requestSubmit());
 }
};
function readHash(){
 const nc=globalThis.IdecamNC.normalize(new URLSearchParams(location.hash.slice(1)).get('nc'));
 if(nc){el('query').value=nc;el('search').requestSubmit();}
}
window.addEventListener('hashchange',readHash);readHash();
const collapse=el('collapse'),legend=document.querySelector('table');
function legendOpen(open){legend.hidden=!open;collapse.textContent=open?'⌃':'⌄';collapse.setAttribute('aria-expanded',String(open));collapse.setAttribute('aria-label',open?'Ocultar referencias':'Mostrar referencias');}
collapse.setAttribute('aria-controls','reference-table');legend.id='reference-table';collapse.onclick=()=>legendOpen(legend.hidden);
const media=matchMedia('(max-width:740px)');legendOpen(!media.matches);media.onchange=()=>legendOpen(!media.matches);
new ResizeObserver(()=>map.invalidateSize({pan:true,animate:false})).observe(el('map-section'));
