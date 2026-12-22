import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {load} from 'cheerio';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const app=read('src/App.jsx');
const names=[...app.matchAll(/content\/(\w+)\.html/g)].map(m=>m[1]).concat(['Contact','HeaderPanels']);
const markup=names.map(name=>read(`src/content/${name}.html`)).join('\n');
const $=load(markup);

test('published content has real destinations and all local image assets exist',()=>{
 assert.doesNotMatch($('body').text(),/Hadkaur|Hardkaur|Body ?Perfect|Bravis|2023|John Deo|Jack Sparrow|Lorem ipsum/i);
 const ids=new Set([...app.matchAll(/id="([^"]+)"/g)].map(m=>m[1]).concat(['contact'], $('[id]').map((_, el) => $(el).attr('id')).get()));
 $('a[href],form[action]').each((_,el)=>{
  const url=$(el).attr('href')||$(el).attr('action');
  assert.doesNotMatch(url,/demo\.bravisthemes|themeforest|javascript:/i);
  if(url.startsWith('#')&&url.length>1) assert.ok(ids.has(url.slice(1)),`broken internal link ${url}`);
 });
 $('img[src]').each((_,el)=>{const src=$(el).attr('src');if(src.startsWith('/assets/')) assert.ok(existsSync(new URL('public'+src,root)),src);});
});

test('Power Gym identity, team and published hours survive future edits',()=>{
 assert.match(markup,/info@powergymuae\.com/);
 assert.match(markup,/tel:\+971566631355/);
 const team=read('src/content/Trainers.html');
 // The team section shows the three Power Gym trainers (Dr Jaison was removed from it on request).
 for (const trainer of ['nithin','bijesh','raj']) assert.match(team,new RegExp(`trainer-${trainer}\\.jpg`));
 assert.doesNotMatch(team,/dr-jaison\.jpg/);
 assert.match(read('src/content/Header.html'),/powergym\/logo\.svg/);
 const hours=load(read('src/content/Timetable.html'));
 assert.equal(hours('.mptt-shortcode-table').length,1);
 // The gym is open 24/7; the timetable lists the gym floor first, then every program the gym runs.
 assert.equal(hours('.mptt-shortcode-table tbody tr').first().text().match(/OPEN 24\/7/g)?.length,7);
 assert.deepEqual(hours('.mptt-shortcode-table tbody td.mptt-shortcode-hours').map((_,el)=>hours(el).text().trim()).get(),
  ['GYM FLOOR','CARDIO','HIIT','AEROBICS','BOXING','PERSONAL TRAINING','REHABILITATION TRAINING','ZUMBA','GROUP CLASSES']);
 assert.match(hours.root().text(),/Open 24 hours a day, 7 days a week/);
 assert.doesNotMatch(load(read('src/content/Membership.html')).text(),/[$€£]|30%/);
 const hero=load(read('src/content/Hero.html'));
 assert.equal(hero('img[src*="hero-athlete"]').length,0);
 assert.equal(hero('.pxl-image-tilt').length,0);
 assert.equal(hero('.powergym-hero__title').length,1);
 assert.deepEqual(hero('.powergym-hero__stat-value').map((_,el)=>hero(el).text()).get(),['10,000 SQ. FT. GYM','24/7 GYM ACCESS','HOIST MACHINES']);
 const ig=load(read('src/content/Instagram.html'));
 assert.equal(ig('.pxl-gallery-carousel').length,0);
 assert.equal(ig('[data-instagram-reels]').length,1);
 const reelsSource=read('src/components/InstagramReels.jsx');
 assert.match(reelsSource,/@drjaisonspowergym/);
 assert.match(reelsSource,/FOLLOW US/);
 assert.doesNotMatch(reelsSource,/Dcja5obNr-H|DcfpWxUN9fw|Db8t7dKt6is|embed\.js|instagram-media/);
 for (const asset of [...reelsSource.matchAll(/['"](\/assets\/powergym\/reel-[^'"]+)['"]/g)].map(m=>m[1])) {
  assert.ok(existsSync(new URL('public'+asset,root)),asset);
 }
});
