import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyDelta} from '../engine.js';
import {documentModel,op,exportProject,importProject} from '../core.js';
test('history delta ignores fully transparent RGB and highlights changed pixels',()=>{
 assert.deepEqual([...historyDelta(new Uint8Array([255,0,0,0,0,0,0,255]),new Uint8Array([0,255,0,0,50,0,0,255]))],[0,150]);
});
test('gradient region and edge softness survive an editable archive round trip',async()=>{
 let p=documentModel('gradient',16,16),m=op(p.active,'gradient',{points:[[0,0],[15,15]],color:[0,100,50,1],color2:[240,100,50,1],gradientScope:'connected',runs:[0,16],tolerance:10}),b=op(p.active,'brush',{points:[[2,2,1]],color:[0,0,0,1],size:10,brush:'round',edgeSoftness:75,spacing:12,flow:100});p.moves=[m,b];let q=await importProject(exportProject(p));assert.deepEqual(q.moves,p.moves);
});
