import {departments,mapUrl} from '../server/maps.js';
const extent=[-71.1,-37.65,-66.25,-31.85];
const project=([x,y])=>[6378137*x*Math.PI/180,6378137*Math.log(Math.tan(Math.PI/4+y*Math.PI/360))];
const [left,bottom]=project(extent.slice(0,2)),[right,top]=project(extent.slice(2));
const width=2280, height=Math.round(width*(top-bottom)/(right-left));
const dx=(right-left)/width,dy=(top-bottom)/height;
const images=Object.entries(departments).map(([code,d])=>{
  const [xmin,ymin]=project(d.bounds.slice(0,2)),[xmax,ymax]=project(d.bounds.slice(2));
  const x=Math.max(0,Math.floor((xmin-left)/dx)),y=Math.max(0,Math.floor((top-ymax)/dy));
  const w=Math.min(width,Math.ceil((xmax-left)/dx))-x,h=Math.min(height,Math.ceil((top-ymin)/dy))-y;
  return {code,x,y,w,h,url:String(mapUrl(code,[left+x*dx,top-(y+h)*dy,left+(x+w)*dx,top-y*dy],w,h,false))};
});
console.log(JSON.stringify({extent,width,height,images}));
