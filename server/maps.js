import departments from './departments.json' with {type:'json'};
import {zones} from './zones.js';
export {departments};
export const geoServer = 'https://geonode-cam.marketsis.com.ar/geoserver';
function like(pattern) {
  return '<ogc:PropertyIsLike wildCard="*" singleChar="?" escapeChar="!" matchCase="false"><ogc:PropertyName>ZONA</ogc:PropertyName><ogc:Literal>'+pattern+'</ogc:Literal></ogc:PropertyIsLike>';
}
const dry = '<ogc:Or>'+like('*SECAN*')+like('*NO*IRRIGAD*')+'</ogc:Or>';
const filters = [like('*URBAN*'), '<ogc:And>'+like('*RURAL*')+'<ogc:Not>'+dry+'</ogc:Not></ogc:And>', like('*INTERFA*'), dry];
export function mapUrl(code,bounds,width,height,detail) {
  const layer=departments[code].layer;
  const rules=zones.map((zone,i)=>{
    const filter=filters[i]?'<ogc:Filter>'+filters[i]+'</ogc:Filter>':'<ElseFilter/>';
    const stroke=detail?'<Stroke><CssParameter name="stroke">#596257</CssParameter><CssParameter name="stroke-width">0.65</CssParameter></Stroke>':'';
    return '<Rule>'+filter+'<PolygonSymbolizer><Fill><CssParameter name="fill">'+zone.atm+'</CssParameter></Fill>'+stroke+'</PolygonSymbolizer></Rule>';
  }).join('');
  const sld='<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc"><NamedLayer><Name>'+layer+'</Name><UserStyle><Name>zonas</Name><IsDefault>1</IsDefault><FeatureTypeStyle>'+rules+'</FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>';
  const u=new URL(geoServer+'/wms');
  u.search=new URLSearchParams({service:'WMS',version:'1.1.1',request:'GetMap',layers:layer,styles:'zonas',format:'image/png',transparent:'true',srs:'EPSG:3857',width,height,bbox:bounds.join(','),sld_body:sld});
  return u;
}
