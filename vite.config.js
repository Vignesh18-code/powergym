import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins: [react(), {
  name:'reference-content-refresh',
  handleHotUpdate({file,server}) {
   // Swiper owns its slide order; remount the document after source edits.
   if(file.includes('/src/')) {server.ws.send({type:'full-reload'});return [];}
  }
 }],
 build:{rollupOptions:{output:{manualChunks:{react:['react','react-dom'],motion:['swiper','lenis'],parser:['html-react-parser']}}}},
 server:{host:'127.0.0.1',port:5173}
});
