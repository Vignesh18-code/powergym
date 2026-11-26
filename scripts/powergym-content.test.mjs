import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {load} from 'cheerio';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const app=read('src/App.jsx');
const names=[...app.matchAll(/content\/(\w+)\.html/g)].map(m=>m[1]).concat(['Contact','HeaderPanels','ReferenceToolbar']);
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
 assert.match(team,/dr-jaison\.jpg/);
 assert.match(team,/DR JAISON PAULSON/);
 assert.match(read('src/content/Header.html'),/powergym\/logo\.svg/);
 const hours=load(read('src/content/Timetable.html'));
 assert.equal(hours('.mptt-shortcode-table').length,1);
 assert.equal(hours('.mptt-shortcode-table tbody tr').first().text().match(/5:30 AM/g)?.length,6);
 assert.match(hours('.mptt-shortcode-table tbody tr').first().text(),/12:00 PM/);
 assert.doesNotMatch(load(read('src/content/Membership.html')).text(),/[$€£]|30%/);
});
