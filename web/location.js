import './idecam-nc.js';
export const inside=([lat,lon])=>lat>=-37.8&&lat<=-31.5&&lon>=-71.5&&lon<=-66;
export const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function coordinatePair(raw){
 let s=raw.trim(), m;
 if(/^https?:\/\//i.test(s)){
   try{
     const u=new URL(s);
     if(!/(^|\.)(google\.(com(\.ar)?|[a-z]{2})|goo\.gl)$/.test(u.hostname))return null;
     const target=decodeURIComponent(u.pathname+u.search+u.hash);
     m=target.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
     if(!m)m=target.match(/(?:@|[?&](?:q|query|ll|destination)=|\/place\/)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
     if(!m)return null;
     s=m[1]+','+m[2];
   } catch{return null;}
 }
 m=s.match(/^(-?\d+(?:[.,]\d+)?)\s*[;\s]\s*(-?\d+(?:[.,]\d+)?)$/)||s.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
 if(!m)return null;
 const pair=m.slice(1).map(v=>Number(v.replace(',','.')));
 if(inside(pair))return pair;
 if(inside([pair[1],pair[0]]))return [pair[1],pair[0]];
 return null;
}
export function positional(nc){
 const xy=globalThis.IdecamNC.position(nc);
 return xy?[xy[1],xy[0]]:null;
}
