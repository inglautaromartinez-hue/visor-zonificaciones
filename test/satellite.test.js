import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceCrop,unavailable} from '../web/satellite.js';
test('Conserva la huella de la tesela original aunque la fuente sea de menor resolución',()=>{
 assert.deepEqual(sourceCrop(80695,157104,1),{x:40347,y:78552,sx:128,sy:0,size:128});
 assert.deepEqual(sourceCrop(80695,157104,2),{x:20173,y:39276,sx:192,sy:0,size:64});
});
test('Rechaza la transparencia y el relleno gris de Esri, admite una imagen uniforme de otro color',()=>{
 const pixels=new Uint8ClampedArray(32*32*4);
 assert.equal(unavailable(pixels),true);
 pixels.fill(204);for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
 assert.equal(unavailable(pixels),true);
 for(let i=0;i<pixels.length;i+=4)pixels[i]=112;
 assert.equal(unavailable(pixels),false);
});
