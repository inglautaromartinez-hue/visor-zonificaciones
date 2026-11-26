import {defineConfig} from 'vite';
import {handle} from './server/worker.js';
export default defineConfig({plugins:[{name:'api-local',configureServer(server){
  server.middlewares.use('/api',async(req,res)=>{
    const r=await handle(new Request('http://localhost/api'+req.url));
    res.writeHead(r.status,Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  });
}}]});
