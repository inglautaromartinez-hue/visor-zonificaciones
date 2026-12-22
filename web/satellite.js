// World Imagery en XYZ. Las teselas se comparten entre recortes del mismo mosaico.
const endpoint = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";
const cache = new Map();


export function sourceCrop(x, y, levels) {
  const n = 2 ** levels, size = 256 / n;
  return { x: Math.floor(x / n), y: Math.floor(y / n), sx: x % n * size, sy: y % n * size, size };
}

export function unavailable(pixels) {
  let missing = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i+3] < 8 || (Math.abs(pixels[i]-204) <= 4 &&
        Math.abs(pixels[i+1]-204) <= 4 && Math.abs(pixels[i+2]-204) <= 4)) missing++;
  }
  return missing > .85 * pixels.length / 4;
}

function surface(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

async function readTile(path) {
  const response = await fetch(endpoint + "/" + path + "?blankTile=false", {
    signal: AbortSignal.timeout(4800), credentials: "omit"
  });
  if (!response.ok || response.headers.get("blank-tile") === "true") return null;
  const image = await createImageBitmap(await response.blob());
  const context = surface(32).getContext("2d");
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, 32, 32);
  if (image.width !== 256 || image.height !== 256 || unavailable(context.getImageData(0, 0, 32, 32).data)) {
    image.close();
    return null;
  }
  return image;
}

function getTile(path) {
  if (!cache.has(path)) {
    if (cache.size >= 96) cache.delete(cache.keys().next().value);
    const job = readTile(path).catch(() => null);
    cache.set(path, job);
    job.then(image => {
      if (!image) setTimeout(() => { if (cache.get(path) === job) cache.delete(path); }, 5000);
    });
  }
  return cache.get(path);
}

async function draw(coords, canvas, signal) {
  const {x, y, z} = coords, ctx = canvas.getContext('2d');
  const deadline = AbortSignal.timeout(12000);
  for (let d=0; d<=Math.min(4,z) && !deadline.aborted; d++) {
    signal.throwIfAborted();
    const crop = sourceCrop(x,y,d);
    const tile = await getTile([z-d,crop.y,crop.x].join('/'));
    signal.throwIfAborted();
    if (!tile) continue;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tile,crop.sx,crop.sy,crop.size,crop.size,0,0,256,256);
    return d;
  }
  ctx.fillStyle='#edf1e9'; ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='#c7d2c8'; ctx.strokeRect(0,0,256,256);
  return -1;
}

export function satelliteLayer(L, options) {
  const layer = L.gridLayer({...options,keepBuffer:1,updateWhenIdle:true});
  const jobs = new WeakMap();
  layer.createTile = function(coords,done) {
    const canvas=surface(256);
    const ac=new AbortController();
    jobs.set(canvas,ac);
    draw(coords,canvas,ac.signal).then(level=>{
      if(ac.signal.aborted)return;
      canvas.dataset.overzoom=String(level);
      done(null,canvas);
    },err=>{if(!ac.signal.aborted)done(err,canvas);});
    return canvas;
  };
  layer.on('tileunload',({tile})=>jobs.get(tile)?.abort());
  layer.coverage = function(map) {
    const viewport=map.getContainer().getBoundingClientRect();
    let enlarged=false;
    for(const tile of layer.getContainer()?.querySelectorAll('canvas[data-overzoom]')||[]) {
      const b=tile.getBoundingClientRect();
      if(b.right<=viewport.left||b.left>=viewport.right||b.bottom<=viewport.top||b.top>=viewport.bottom)continue;
      if(+tile.dataset.overzoom<0)return 'missing';
      if(+tile.dataset.overzoom>0)enlarged=true;
    }
    return enlarged?'enlarged':'native';
  };
  return layer;
}
