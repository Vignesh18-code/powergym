import worker from '../server/index.js';
import {createLocalDatabase} from './sqlite-d1.mjs';
// Vite-only, loopback-only staff preview. Never imported into the Worker bundle.
// extraEnv carries local-only secrets (e.g. OPENAI_API_KEY from .env) into the Worker env for /api/chat.
export function billingPreview(extraEnv={}){return {name:'billing-local-preview',apply:'serve',configureServer(server){
 const db=createLocalDatabase();server.httpServer?.once('close',()=>db.close());
 server.middlewares.use(async(req,res,next)=>{
  if(!req.url?.startsWith('/api/'))return next();
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)){res.statusCode=403;return res.end('Local preview only');}
  try{
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value&&!key.startsWith('oai-'))headers.set(key,Array.isArray(value)?value.join(','):value);
   headers.set('oai-authenticated-user-id','local-preview-owner');headers.set('oai-authenticated-user-email','vignesh.teach01@gmail.com');
   const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
   const result=await worker.fetch(request,{DB:db,BILLING_MODE:'test',...extraEnv});
   res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.statusCode=500;res.end('Local preview failed');}
 });
}};}
