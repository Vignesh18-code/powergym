import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
const root=process.cwd(), source=await fs.readFile('/tmp/hadkaur-reference.html','utf8'), $=load(source);
await fs.mkdir('src/content',{recursive:true}); await fs.mkdir('public/assets',{recursive:true});
const sections=[['Hero',['0e87d67']],['Services',['d2cd72f']],['About',['e88dfc0']],['ExerciseMarquee',['5a9a228']],['Features',['82c46e8','8856655']],['BmiCalculator',['fba4d1f']],['Trainers',['db6b7db','5a72423','abb257f']],['Timetable',['9285c5c','9381204']],['Partners',['088a9a4','a053e8a']],['Events',['6d26b4c']],['News',['ab6332a']]];
const assets=new Map(), jobs=[];
function local(url,base='https://demo.bravisthemes.com/hadkaur/'){
 if(!url||url.startsWith('data:')||url.startsWith('#'))return url;
 const u=new URL(url,base);if(!/^https?:$/.test(u.protocol))return url;
 const key=u.href;if(assets.has(key))return assets.get(key);
 const name=decodeURIComponent(path.basename(u.pathname)).replace(/[^a-zA-Z0-9_.-]/g,'-');
 const file='/assets/'+createHash('md5').update(key).digest('hex').slice(0,8)+'-'+name+(u.hostname==='fonts.googleapis.com'?'.css':'');
 assets.set(key,file);jobs.push({url:key,file});return file;
}
function clean(html){
 const q=load(html,null,false);
 q('script,noscript,.sub-menu,.pxl-menu-toggle,.pxl-swiper-lazy-preloader').remove();
 q('*').each((i,el)=>{
  for(const k of Object.keys(el.attribs||{}))if(k.startsWith('on'))q(el).removeAttr(k);
  if(el.name==='img'){
   let url=q(el).attr('data-src')||q(el).attr('src');if(url)q(el).attr('src',local(url));
   q(el).removeAttr('srcset data-srcset sizes data-src');
   q(el).attr('loading',q(el).closest('.elementor-element-0e87d67').length?'eager':'lazy');
  }
  const style=q(el).attr('style');if(style)q(el).attr('style',style.replace(/url\(['"]?([^)'"\s]+)['"]?\)/g,(_,url)=>`url('${local(url)}')`));
  if(el.name==='a'){
   const href=q(el).attr('href')||'',text=q(el).text().trim().toLowerCase();
   if(href.includes('demo.bravisthemes.com/hadkaur')||href==='#'){
    let anchor= /contact|join|get started|get membership|register/.test(text+href)?'contact':/classes/.test(href+text)?'timetable':/service/.test(href+text)?'services':/team|trainer/.test(href+text)?'trainers':/blog|2023|news/.test(href+text)?'news':/about|pages/.test(href+text)?'about':'home';
    q(el).attr('href','#'+anchor);
   }
  }
  if(el.name==='input'){q(el).removeAttr('value');q(el).attr('aria-label',q(el).attr('placeholder')||q(el).attr('name')||'Input');}
  if(el.name==='select')q(el).attr('aria-label',q(el).attr('class'));
 });
 return q.html();
}
let header=$('#pxl-header-elementor').clone();header.find('.pxl-header-elementor-sticky,.pxl-header-mobile,.pxl-hidden-template').remove();
// The desktop header is retained; the responsive navigation is rendered by React.
await fs.writeFile('src/content/Header.html',clean($.html(header)));
await fs.writeFile('src/content/Footer.html',clean($.html($('#pxl-footer-elementor'))));
for(const [name,ids] of sections)await fs.writeFile(`src/content/${name}.html`,clean(ids.map(id=>$.html($('.elementor-131 > .elementor-element-'+id).first())).join('\n')));
const cssFiles=[];
for(const el of $('link[rel="stylesheet"]').toArray()){
 const href=$(el).attr('href');if(/pxl-main-css|font-awesome|mptt-style|custom-frontend|post-(9|131|2991|127|118|5367|5583|95)\.css|animate.min.css|flaticon|pxl-caseicon|pxl-grid|pxl-style|pxl-base|fonts.googleapis/.test(href))cssFiles.push(local(href));
}
const inline=$('#pxl-style-inline-css').text()+'\n'+$('#pxl-page-dynamic-css').text();
await fs.writeFile('public/assets/reference-inline.css',inline);
await fs.writeFile('src/reference-styles.js',`export const styles = ${JSON.stringify([...cssFiles,'/assets/reference-inline.css'],null,2)};\n`);
await fs.writeFile('src/content/body-class.txt',$('body').attr('class'));
let index=0,failures=[];
async function worker(){while(index<jobs.length){let {url,file}=jobs[index++];try{
 if(!file.endsWith('.css')&&!url.includes('fonts.googleapis')){try{await fs.access(path.join(root,'public',file));continue;}catch{}}
 const response=await fetch(url);if(!response.ok)throw new Error(response.status);
 let data=Buffer.from(await response.arrayBuffer());
 if(file.endsWith('.css')||url.includes('fonts.googleapis')){
  let css=data.toString();css=css.replace(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]*?))\s*\)/g,(_,a,b,c)=>`url("${local(a||b||c,url)}")`);
  data=Buffer.from(css);
 }
 await fs.writeFile(path.join(root,'public',file),data);
}catch(e){failures.push({url,error:String(e)});}}}
await Promise.all(Array.from({length:8},worker));
await fs.writeFile('scripts/asset-manifest.json',JSON.stringify([...assets].map(([url,file])=>({url,file})),null,2));
console.log(JSON.stringify({assets:assets.size,failures}));
