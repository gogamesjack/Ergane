import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BRUSHES,seeded,shapeRuns,runsToMask,maskToRuns,combineRuns,invertRuns,boundsOfRuns,selectionMask,morphRuns,opaqueRuns,mixPixels,effectPixels,symmetryMatrix,brushSamples} from '../premium.js';
import {documentModel,layer,op,autoGroup,moveGroups,mergeGroups,splitGroups,exportProject,importProject} from '../core.js';
import {applyMove} from '../engine.js';
const count=r=>r.reduce((a,v,i)=>i%2?a+v:a,0);
test('rectangle, ellipse and lasso use pixel centers and stable compact runs',()=>{
  assert.deepEqual(shapeRuns(4,4,'rect',[[1,1],[3,3]]),[5,2,9,2]);
  assert.deepEqual(shapeRuns(4,4,'lasso',[[1,1],[3,1],[3,3],[1,3]]),[5,2,9,2]);
  assert.equal(count(shapeRuns(6,6,'ellipse',[[0,0],[6,6]])),32);
  assert.deepEqual(shapeRuns(4,4,'lasso',[[0,0],[4,0],[0,4]]),[0,3,4,2,8,1]);
});
test('union, subtraction, intersection, inverse, opaque selection and bounds',()=>{
  const a=[0,4],b=[2,4];
  assert.deepEqual(combineRuns(a,b,4,2,'add'),[0,6]);
  assert.deepEqual(combineRuns(a,b,4,2,'subtract'),[0,2]);
  assert.deepEqual(combineRuns(a,b,4,2,'intersect'),[2,2]);
  assert.deepEqual(invertRuns(a,4,2),[4,4]);
  assert.deepEqual(boundsOfRuns([5,2,9,2],4,4),{x:1,y:1,w:2,h:2});
  assert.deepEqual(opaqueRuns(new Uint8ClampedArray([255,0,0,255,0,0,0,0])),[0,1]);
  assert.deepEqual(maskToRuns(runsToMask([2,3],4,2)),[2,3]);
});
test('grow, shrink and feather modify only selected geometry',()=>{
  assert.equal(count(morphRuns([12,1],5,5,1,true)),9);
  assert.deepEqual(morphRuns([6,3,11,3,16,3],5,5,1,false),[12,1]);
  let m=selectionMask({runs:[12,1],feather:1},5,5);assert.ok(m[12]>0&&m[12]<255);assert.equal(m[0],0);assert.equal(m[6],m[12]);
  assert.equal(count(morphRuns([5100,1],100,100,20,true)),41*21);
});
test('selection respects transparency and alpha lock',()=>{
  let before=new Uint8ClampedArray([255,0,0,255,0,0,0,0,10,20,30,128]),after=new Uint8ClampedArray([0,0,255,255,0,0,255,255,255,255,255,255]);
  assert.deepEqual([...mixPixels(before,after,new Uint8Array([0,255,0]))],[255,0,0,255,0,0,255,255,10,20,30,128]);
  assert.deepEqual([...mixPixels(before,after,null,true)],[0,0,255,255,0,0,0,0,255,255,255,128]);
  let b=mixPixels(new Uint8ClampedArray([255,0,0,255]),new Uint8ClampedArray([0,0,0,0]),new Uint8Array([128]));assert.deepEqual([...b],[255,0,0,127]);
});
test('all twelve filters are stable and preserve dimensions',()=>{
  let w=3,h=3,d=new Uint8ClampedArray(w*h*4);d.set([255,0,0,255],16);
  for(let effect of ['hue','saturation','brightness','contrast','grayscale','invert','blur','sharpen','posterize','pixelate','grain','outline']){let m={effect,amount:effect==='hue'?120:effect==='grayscale'||effect==='invert'?100:2,color:[120,100,50,1],seed:123};let a=effectPixels(d,w,h,m);assert.equal(a.length,d.length);assert.deepEqual(a,effectPixels(d,w,h,m),effect);assert.notDeepEqual(a,new Uint8ClampedArray(0))}
  assert.deepEqual([...effectPixels(d,w,h,{effect:'hue',amount:120}).slice(16,20)],[0,255,0,255]);
  assert.deepEqual([...effectPixels(d,w,h,{effect:'invert',amount:100}).slice(16,20)],[0,255,255,255]);
  assert.deepEqual([...effectPixels(d,w,h,{effect:'outline',amount:1,color:[120,100,50,1]}).slice(0,4)],[0,255,0,255]);
});
test('brush sample spacing, deterministic seeds and radial symmetry',()=>{
  assert.equal(Object.keys(BRUSHES).length,10);let a=seeded(123),b=seeded(123),c=seeded(124);assert.equal(a(),b());assert.notEqual(b(),c());
  assert.deepEqual(brushSamples([[0,0,1],[10,0,1]],10,50),[[0,0,1],[5,0,1],[10,0,1]]);
  assert.equal(symmetryMatrix(100,100,'both').length,4);let r=symmetryMatrix(100,100,'radial',4);assert.equal(r.length,4);let [aa,bb,cc,dd,e,f]=r[1];assert.ok(Math.abs(aa*50+cc*20+e-80)<1e-6);assert.ok(Math.abs(bb*50+dd*20+f-50)<1e-6);
});
test('actual operation dispatch clips an adjustment to its replay selection',()=>{
  let data=new Uint8ClampedArray([255,0,0,255,255,0,0,255]);const ctx={save(){},restore(){},getImageData(){return {data:new Uint8ClampedArray(data)}},putImageData(i){data=new Uint8ClampedArray(i.data)}};
  let c={width:2,height:1,getContext(){return ctx}};
  applyMove(c,{type:'effect',effect:'hue',amount:120,selection:{runs:[0,1],feather:0}},{});assert.deepEqual([...data],[0,255,0,255,255,0,0,255]);
  applyMove(c,{type:'effect',effect:'invert',amount:100,selection:{runs:[1,1],feather:0}},{});assert.deepEqual([...data],[0,255,0,255,0,255,255,255]);
});
test('premium operations remain replayable and transferable after archive round trip',async()=>{
  let p=documentModel('Premium',10,10),l=layer('Other'),sel={runs:[11,3,21,3],feather:2};p.layers.push(l);
  let brush=op(p.active,'brush',{brush:'charcoal',spacing:27,flow:65,seed:123,size:4,points:[[1,1,1],[3,3,1]],color:[100,80,50,.9],selection:sel,symmetry:'radial',radial:6});
  let t=op(p.active,'transform',{rotation:45,sx:1.5,sy:.5,dx:3,dy:-2,selection:sel,bounds:{x:1,y:1,w:3,h:2},smooth:true});
  let paste=op(p.active,'paste',{rotation:0,sx:1,sy:1,dx:0,dy:0,selection:sel,recipe:[brush,t],bounds:t.bounds});
  let adjust=op(p.active,'effect',{effect:'grain',amount:20,seed:10,selection:sel});
  p.moves.push(brush,t,paste,adjust);let q=await importProject(exportProject(p));assert.deepEqual(q.moves,p.moves);
  assert.equal(mergeGroups(q,new Set([brush.group,t.group])),true);let group=q.moves[0].group;moveGroups(q,new Set([group,paste.group]),l.id);assert.deepEqual(q.moves.map(m=>m.layer),[l.id,l.id,l.id,p.active]);assert.deepEqual(q.moves[2].recipe,paste.recipe);splitGroups(q,new Set([group]));assert.equal(q.moves[0].group,brush.id);
  assert.deepEqual((await importProject(exportProject(q))).moves,q.moves)
});
test('auto-grouping does not merge different texture or selection settings',()=>{
  let p=documentModel(),common={size:8,hardness:80,color:[1,2,3,1],points:[[1,1],[4,4]],time:100,brush:'chalk',selection:{runs:[0,1],feather:0}},a=op(p.active,'brush',common),b=op(p.active,'brush',{...common,time:101,brush:'charcoal'}),c=op(p.active,'brush',{...common,time:101,selection:{runs:[1,1],feather:0}});autoGroup(a,b);autoGroup(a,c);assert.notEqual(a.group,b.group);assert.notEqual(a.group,c.group);
});
test('malformed premium archive is rejected before replay',async()=>{
  let p=documentModel('Bad',10,10);p.moves.push(op(p.active,'effect',{effect:'grain',amount:20,selection:{runs:[95,20],feather:0}}));await assert.rejects(()=>importProject(exportProject(p)),/selection mask/);
});
