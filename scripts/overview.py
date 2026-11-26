"""Genera el mosaico de escala provincial y comprueba cada respuesta WMS."""
import concurrent.futures, io, json, pathlib, sys, subprocess, time, urllib.request
from PIL import Image
config=json.loads(subprocess.check_output(['node','scripts/overview.mjs']))
cache=pathlib.Path(sys.argv[1]);cache.mkdir(parents=True, exist_ok=True)
def fetch(item):
    path=cache/(item['code']+'.png')
    for attempt in range(3):
        try:
            if path.exists(): data=path.read_bytes()
            else:
                with urllib.request.urlopen(item['url'],timeout=120) as r: data=r.read()
            im=Image.open(io.BytesIO(data)).convert('RGBA')
            if im.size!=(item['w'],item['h']) or not im.getchannel('A').getbbox(): raise ValueError('imagen vacía o tamaño incorrecto')
            path.write_bytes(data)
            print(item['code'],len(data),flush=True)
            return im
        except Exception:
            path.unlink(missing_ok=True)
            if attempt==2: raise
            time.sleep(3+3*attempt)
out=Image.new('RGBA',(config['width'],config['height']))
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    for item,im in zip(config['images'],pool.map(fetch,config['images'])):out.alpha_composite(im,(item['x'],item['y']))
out.save('public/data/atm.webp','WEBP',lossless=True,method=5)
