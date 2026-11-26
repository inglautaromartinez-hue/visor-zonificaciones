import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {topology} from 'topojson-server';
import {classify} from '../server/zones.js';
const source=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(source.numberMatched!==source.features.length) throw Error('Descarga provincial incompleta');
const features=source.features.filter(f=>f.geometry).map(f=>({
  type:'Feature', properties:{z:classify(f.properties.clasificac)}, geometry:f.geometry
}));
const result=topology({zones:{type:'FeatureCollection',features}},1e8);
writeFileSync('public/data/provincia.topo.gz',gzipSync(JSON.stringify(result),{level:9}));
console.log(features.length,'geometrías provinciales');
