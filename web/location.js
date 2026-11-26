import proj4 from 'proj4';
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
 const m=nc.match(/^\d{2}(2\d{6})(6\d{6})(?:\d{5})?$/);
 if(!m)return null;
 const [lon,lat]=proj4('+proj=tmerc +lat_0=-90 +lon_0=-69 +k=1 +x_0=2500000 +y_0=0 +ellps=WGS84 +units=m +no_defs +towgs84=-0.41,0.46,-0.35','EPSG:4326',[+m[1],+m[2]]);
 return inside([lat,lon])?[lat,lon]:null;
}
