import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendBrushSamples,brushSamples} from '../premium.js';
import {brushBounds,unionBounds,prefixLength,Renderer} from '../engine.js';
import {documentModel,layer,op,groupMoves,moveGroups} from '../core.js';

test('incremental brush sampling exactly preserves full replay spacing and pressure',()=>{
 const pts=[[12,3,.25],[17,8,.5],[17,8,.8],[18,11,.9],[32,27,1],[35,30,.3]],state={index:0,carry:0},output=[];
 for(let i=1;i<=pts.length;i++)output.push(...appendBrushSamples(pts.slice(0,i),12,17,state));
 assert.deepEqual(output,brushSamples(pts,12,17));
 assert.equal(appendBrushSamples(pts,12,17,state).length,0);
});
test('dirty brush bounds cover original and mirrored stroke without escaping canvas',()=>{
 const m={points:[[10,5],[20,7]],size:10,symmetry:'horizontal'},b=brushBounds(100,80,m);
 assert.ok(b.x<=5&&b.x+b.width>=95);
 assert.ok(b.y===0&&b.y+b.height>=12);
 assert.deepEqual(unionBounds({x:2,y:4,width:5,height:6},{x:4,y:1,width:10,height:4}),{x:2,y:1,width:12,height:9});
});
test('history groups follow the last member, including noncontiguous merged moves',()=>{
 const a={group:'a',id:'1'},b={group:'b',id:'2'},c={group:'a',id:'3'};
 assert.deepEqual(groupMoves([a,b,c]),[[b],[a,c]]);
 assert.equal(prefixLength([a,b],[a,b,c]),2);
 assert.equal(prefixLength([a,b],[a,c]),1);
});
// Deterministic small fake Canvas context verifies cache/replay decisions; browser-smoke.html
// separately exercises the native Canvas API and pixel outputs.
test('rebuild reuses untouched layers, appends only suffix, and invalidates changed recipes',async()=>{
 let oldDocument=globalThis.document;
 function fakeCanvas(){let c={width:0,height:0,paint:0,clears:0};let ctx={save(){},restore(){},clearRect(){c.clears++},fillRect(){c.paint++},drawImage(){}};c.getContext=()=>ctx;return c}
 globalThis.document={createElement:()=>fakeCanvas()};
 try{
  const p=documentModel('cache',32,32),base=p.active,other=layer('Other');p.layers.push(other);
  let a=op(base,'select-fill',{color:[0,100,50,1]}),b=op(other.id,'select-fill',{color:[120,100,50,1]});p.moves=[a,b];
  const r=new Renderer(fakeCanvas());r.view.width=32;r.view.height=32;await r.rebuild(p);
  let c=r.layers.get(base),d=r.layers.get(other.id),revOther=r.revisions.get(other.id);assert.equal(c.paint,1);assert.equal(d.paint,1);
  let e=op(base,'select-fill',{color:[240,100,50,1]});p.moves.push(e);await r.rebuild(p);assert.equal(c.paint,2);assert.equal(c.clears,0);assert.equal(r.revisions.get(other.id),revOther);
  p.moves.pop();await r.rebuild(p);assert.equal(c.clears,1);assert.equal(c.paint,3);assert.equal(d.paint,1);
  moveGroups(p,new Set([a.group]),other.id);await r.rebuild(p);assert.equal(c.clears,2);assert.equal(d.clears,1);assert.equal(r.layers.get(other.id),d);
 }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument}
});
test('archive rejects an incomplete drawing operation before attempting canvas replay',async()=>{
 const {exportProject,importProject}=await import('../core.js'),p=documentModel('invalid',32,32);
 p.moves.push(op(p.active,'brush',{color:[0,100,50,1],size:4}));
 await assert.rejects(()=>importProject(exportProject(p)),/Missing drawing points/);
});
