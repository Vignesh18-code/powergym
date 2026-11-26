import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
test('membership uses the unmodified reference jQuery effects factory', () => {
  const original = read('./fixtures/referenceJquery.original.js');
  const body = original.slice(original.indexOf('function(ie,e){') + 'function(ie,e){'.length, original.lastIndexOf('});'));
  const bundled = read('../src/vendor/jquery.reference.js');
  assert.equal(bundled.slice(bundled.indexOf('createReferenceJquery(ie, e) {') + 'createReferenceJquery(ie, e) {'.length, -2), body);
});

function fixture() {
  const effects = [];
  const controls = Array.from({length:4}, (_, index) => {
    let active = index % 2 === 0;
    const listeners = new Map(), attributes = {};
    return {dataset:{target:index%2 ? '#yearly' : '#monthly'}, listeners, attributes,
      classList:{contains:()=>active,toggle:()=>{active=!active;}},
      setAttribute:(key,value)=>{attributes[key]=value;},
      addEventListener:(type,fn)=>listeners.set(type,fn),
      removeEventListener:type=>listeners.delete(type),
    };
  });
  const panels = ['monthly','yearly'].map(id=>({id,style:id==='monthly'?'display: block;':null,
    getAttribute(){return this.style;},setAttribute(key,value){this.style=value;},removeAttribute(){this.style=null;},
  }));
  panels.slideUp = duration => effects.push(['up',duration]);
  panels.stop = (...args) => effects.push(['stop',...args]);
  const section = {
    querySelectorAll: selector => selector.includes('navigation') ? controls.slice(0,2) : controls,
    querySelector: selector => panels.find(panel=>'#'+panel.id===selector),
  };
  const jquery = element => element===section ? {find:()=>panels} : {slideDown:duration=>effects.push(['down',element.id,duration])};
  const source = read('../src/motion/referenceMembership.js').replace(/^import .*;\n/gm,'').replace('export function','function');
  const setup = new Function('createReferenceJquery','window', source+'\nreturn setupReferenceMembership;')(()=>jquery,{});
  let reduced=false;
  const cleanup = setup(section,()=>reduced);
  const click = index => controls[index].listeners.get('click')({preventDefault(){}});
  return {controls,panels,effects,click,cleanup,setReduced:()=>{reduced=true;}};
}

test('clicking the same active-side control flips both ways and preserves queued source effects',()=>{
  const f=fixture();
  f.click(0);f.click(0);f.click(1);
  assert.deepEqual(f.effects,[['up',300],['down','yearly',300],['up',300],['down','monthly',300],['up',300],['down','yearly',300]]);
  assert.deepEqual(f.controls.map(c=>c.attributes['aria-selected']),['false','true','false','true']);
  f.cleanup();
});

test('keyboard, reduced motion, and teardown preserve the selected panel contract',()=>{
  const f=fixture();f.setReduced();
  f.controls[0].listeners.get('keydown')({key:' ',preventDefault(){}});
  assert.deepEqual(f.effects,[['up',0],['down','yearly',0]]);
  f.cleanup();
  assert.deepEqual(f.effects.at(-1),['stop',true,true]);
  assert.equal(f.controls[0].listeners.size,0);
  assert.deepEqual(f.panels.map(p=>p.style),['display: block;',null]);
});
