import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('both HTML pages load the same classic script, and the generated build is current',()=>{
 for(const name of ['index.html','editor.html']){
  const html=read(name);
  assert.match(html,/<script src="ergane\.js"/);
  assert.doesNotMatch(html,/<script[^>]+type="module"/);
 }
 assert.match(read('sw.js'),/\.\/ergane\.js/);
 execFileSync(process.execPath,[new URL('../build.mjs',import.meta.url).pathname,'--check']);
});
test('distribution initializes gallery and wires all static buttons in a classic-script VM',async()=>{
 const html=read('index.html'),nodes=[],ids=new Map();
 class Element{
  constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.id=attrs.id;this.type=attrs.type;this.value=attrs.value||'';this.hidden='hidden' in attrs;this.children=[];this.dataset={};if(attrs['data-size'])this.dataset.size=attrs['data-size'];}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  showModal(){this.open=true}
  close(){this.open=false}
  click(){this.clicked=true;this.onclick?.()}
 }
 for(let m of html.matchAll(/<([a-z][\w-]*)([^<>]*)>/gi)){let attrs={};for(let a of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';let e=new Element(m[1],attrs);nodes.push(e);if(e.id)ids.set(e.id,e)}
 const $=id=>ids.get(id),document={getElementById:$,cookie:'',createDocumentFragment:()=>new Element('div'),querySelectorAll:s=>s==='[data-size]'?nodes.filter(e=>e.dataset.size):[]};
 const context={document,console,TextEncoder,TextDecoder,localStorage:{getItem:()=>null},indexedDB:{open(){let r={result:{transaction(){let t={objectStore(){return {getAll:()=>({result:[]})}}};queueMicrotask(()=>t.oncomplete());return t}}};queueMicrotask(()=>r.onsuccess());return r}}};
 runInNewContext(read('ergane.js'),context,{filename:'ergane.js'});
 await context.ErganeReady;
 assert.equal($('status').textContent,'');
 assert.equal($('empty').hidden,false);
 for(const b of nodes.filter(e=>e.tagName==='BUTTON'&&e.id&&e.id!=='createBtn'))assert.equal(typeof b.onclick,'function',b.id);
 assert.equal(typeof $('create').onsubmit,'function');
 $('new').click();assert.equal($('dialog').open,true);assert.equal($('imageFields').hidden,true);
 $('cancel').click();assert.equal($('dialog').open,false);
 $('reference').click();assert.equal($('imageFields').hidden,false);
 nodes.filter(e=>e.dataset.size)[1].click();assert.equal($('width').value,'1920');assert.equal($('height').value,'1080');
 $('open').click();assert.equal($('archive').clicked,true);
});
