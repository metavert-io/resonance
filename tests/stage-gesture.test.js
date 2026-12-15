import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stageGesture} from '../web/stage-gesture.js';
test('Touch drift, secondary fingers, and a cancelled touch do not take the camera',()=>{
 const events=[];
 const g=stageGesture((x,y)=>events.push([x,y]),()=>events.push('end'));
 const e=(x,y,id=3)=>({pointerId:id,pointerType:'touch',clientX:x,clientY:y});
 g.down(e(0,0));g.move(e(4,3));g.move(e(15,5));g.move(e(100,1,4));g.end(e(4,3));
 assert.deepEqual(events,[]);
 g.down(e(0,0));g.move(e(10,0));g.move(e(22,0));g.move(e(25,0));g.end(e(25,0));g.end(e(25,0));
 assert.deepEqual(events,[[22,0],[3,0],'end']);
 g.down(e(1,0));g.clear();g.move(e(31,0));g.end(e(31,0));
 assert.equal(events.length,3);
});
