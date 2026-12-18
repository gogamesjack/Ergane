import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInThisContext} from 'node:vm';
import {documentModel} from '../core.js';

// A deliberately minimal DOM/Canvas/IndexedDB double exercises startup and click bindings.
// This does NOT emulate CSS layout, real Canvas pixels, browser storage timing, or touch hardware.
test('studio initializes, navigates touch panels, changes tools and pigment, and toggles focus',async()=>{
 const html=readFileSync(new URL('../editor.html',import.meta.url),'utf8'),p=documentModel('UI smoke',128,96),nodes=[],byId=new Map();
 class Element{
  constructor(tag='div',attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.id=attrs.id||'';this.value=attrs.value||'';this.checked='checked' in attrs;this.hidden='hidden' in attrs;this.inert='inert' in attrs;this.children=[];this.width=0;this.height=0;this.clientWidth=390;this.clientHeight=600;this.style={setProperty(){}};this.dataset={};for(let [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;
   this.classes=new Set((attrs.class||'').split(/\s+/));this.classList={contains:x=>this.classes.has(x),toggle:(x,v)=>{let b=v===undefined?!this.classes.has(x):!!v;b?this.classes.add(x):this.classes.delete(x);return b},add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)}}
  setAttribute(k,v){this.attrs[k]=String(v)} append(...items){for(let i of items){if(i?.fragment)this.children.push(...i.children);else this.children.push(i)}if(this.tagName==='SELECT'&&!this.value&&this.children.length)this.value=this.children[0].value}
  replaceChildren(...items){this.children=[];this.append(...items)}get firstElementChild(){return this.children[0]||new Element()}get options(){return this.children}querySelectorAll(){return this.children.filter(c=>c.tagName==='BUTTON')}closest(){return new Element()}
  addEventListener(){}getBoundingClientRect(){return {left:0,top:0,width:390,height:600}}getContext(){return {save(){},restore(){},clearRect(){},drawImage(){},beginPath(){},stroke(){},setLineDash(){},moveTo(){},lineTo(){},strokeRect(){}}}
  toDataURL(){return 'data:image/png;base64,test'}scrollIntoView(){}
 }
 for(let m of html.matchAll(/<([a-z][\w-]*)([^<>]*)>/gi)){let attrs={};for(let a of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';let e=new Element(m[1],attrs);nodes.push(e);if(e.id)byId.set(e.id,e)}
 const $=id=>byId.get(id);$('effect').value='hue';$('selectionMode').value='replace';$('shadeMode').value='tint';$('symmetry').value='none';$('blend').value='source-over';
 $('swatch').append(new Element());$('layersPane').hidden=false;$('historyPane').hidden=true;
 const body=new Element('body'),studio=nodes.find(e=>e.classes.has('studio')),center=nodes.find(e=>e.classes.has('center'));
 const doc={cookie:'',title:'',body,visibilityState:'visible',getElementById:$,querySelector(s){return s==='.studio'?studio:s==='.center'?center:null},querySelectorAll(s){let k=s.match(/^\[(data-[^\]]+)\]$/)?.[1];return k?nodes.filter(e=>k in e.attrs):[]},createElement:t=>new Element(t),createDocumentFragment(){let e=new Element();e.fragment=true;return e},addEventListener(){}};
 let alerts=[],g={document:doc,location:{search:'?id='+p.id},localStorage:{getItem:()=>null},matchMedia:()=>({matches:true,addEventListener(){}}),ResizeObserver:class{observe(){}},window:{addEventListener(){}},addEventListener(){},requestAnimationFrame(fn){queueMicrotask(fn);return 1},cancelAnimationFrame(){},alert:s=>alerts.push(s),indexedDB:{open(){let r={result:{transaction(){let t={objectStore(){return {getAll:()=>({result:[]}),get:()=>({result:p})}}};queueMicrotask(()=>t.oncomplete());return t}}};queueMicrotask(()=>r.onsuccess());return r}}};
 for(let [k,v] of Object.entries(g))globalThis[k]=v;
 runInThisContext(readFileSync(new URL('../ergane.js',import.meta.url),'utf8'),{filename:'ergane.js'});
 await globalThis.ErganeReady;
 for(const b of nodes.filter(e=>e.tagName==='BUTTON'&&(e.id||e.dataset.tool||e.dataset.panel||e.dataset.openPanel))){assert.equal(typeof b.onclick,'function','Unwired button: '+(b.id||JSON.stringify(b.dataset)))}
 assert.deepEqual(alerts,[]);assert.equal(studio.inert,false);assert.equal($('title').textContent,'UI smoke');
 $('mobileTools').onclick();assert.equal($('toolPanel').classList.contains('open'),true);assert.equal(center.inert,true);
 $('selectionQuick').onclick();assert.equal($('toolPanelTitle').textContent,'Selection & transform');
 const lasso=nodes.find(e=>e.dataset.tool==='select-lasso');lasso.onclick();assert.equal($('canvasHint').textContent,'Lasso');assert.equal(center.inert,false);
 $('mobilePigment').onclick();assert.equal($('toolPanelTitle').textContent,'Pigment');assert.ok($('palette').children.length>=7);
 $('mobileCanvas').onclick();$('quickSize').value='36';$('quickSize').oninput();assert.equal($('size').value,'36');assert.equal($('quickSizeValue').textContent,'36 px');
 $('mobileHistory').onclick();assert.equal($('historyPane').hidden,false);assert.equal($('historyRange').textContent,'No moves yet');
 $('closeRight').onclick();$('focusMode').onclick();assert.equal(body.classList.contains('focus-mode'),true);$('focusMode').onclick();assert.equal(body.classList.contains('focus-mode'),false);
});
