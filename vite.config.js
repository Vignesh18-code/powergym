import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {billingPreview} from './scripts/billing-preview.mjs';

// GitHub Pages serves the site from /powergym/; other hosts serve it from the root.
const base = process.env.BASE_PATH || '/';

// Source files and copied public stylesheets name assets as root-absolute "/assets/…".
// Under a sub-path base those must become "<base>assets/…"; the source itself stays unchanged.
const ROOT_ASSET = /(["'(\s=])\/assets\//g;
const prefixAssets = text => text.replace(ROOT_ASSET, `$1${base}assets/`);

function baseAssetPaths() {
 let outDir;
 return {
  name: 'base-asset-paths',
  apply: () => base !== '/',
  configResolved(config) { outDir = config.build.outDir; },
  transform(code, id) {
   if (id.includes('/node_modules/') || id.endsWith('.css') || !/\.(jsx?|html\?raw)$/.test(id)) return null;
   return code.includes('/assets/') ? {code: prefixAssets(code), map: null} : null;
  },
  async writeBundle() {
   const dir = join(outDir, 'assets');
   for (const file of await readdir(dir)) {
    if (!file.endsWith('.css')) continue;
    const path = join(dir, file), css = await readFile(path, 'utf8'), next = prefixAssets(css);
    if (next !== css) await writeFile(path, next);
   }
  },
 };
}

export default defineConfig({
 publicDir: process.env.SITE_PUBLIC_DIR || 'public',
 base,
 plugins: [react(), billingPreview(), baseAssetPaths(), {
  name:'reference-content-refresh',
  handleHotUpdate({file,server}) {
   // Swiper owns its slide order; remount the document after source edits.
   if(file.includes('/src/')) {server.ws.send({type:'full-reload'});return [];}
  }
 }],
 build:{rollupOptions:{output:{manualChunks:{react:['react','react-dom','react-dom/client'],motion:['./src/vendor/swiper-5.3.6.js','./src/vendor/wow.reference.js','./src/vendor/vanilla-tilt.reference.js'],parser:['html-react-parser']}}}},
 server:{host:'127.0.0.1',port:5173}
});
