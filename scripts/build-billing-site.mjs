import {mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
await rm('dist',{recursive:true,force:true});
await rm('.openai/site-local-public',{recursive:true,force:true});
await cp('public','.openai/site-local-public',{recursive:true,filter:path=>!path.startsWith('public/newassets')});
execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir','dist/client'],{stdio:'inherit',env:{...process.env,BASE_PATH:'/',SITE_PUBLIC_DIR:'.openai/site-local-public'}});
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await build({entryPoints:['server/index.js'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022'});
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/.openai/drizzle',{recursive:true});
await writeFile('dist/server/wrangler.json',JSON.stringify({name:'powergym-memberships',main:'index.js',compatibility_date:'2026-11-18',
 assets:{directory:'../client',binding:'ASSETS',run_worker_first:true,html_handling:'none'},
 d1_databases:[{binding:'DB',database_name:'powergym-memberships',database_id:'00000000-0000-4000-8000-000000000000'}]},null,2));
const source=await readFile('dist/server/index.js','utf8');if(!source.includes('fetch(request, env)'))throw new Error('Missing Worker entrypoint');
console.log('Built React assets and membership Worker.');
