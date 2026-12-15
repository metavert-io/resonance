import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {architecture} from '../web/stage.js';
import {uniforms} from '../web/render.js';
import {lyricBox,lyricFocus} from '../web/letters.js';
import {arrange,sample} from '../plugins/festival/director.js';
import {parseLRC,phraseScore} from '../plugins/festival/hooks.js';
import map from '../assets/score.json' with {type:'json'};

const show=arrange(map);
show.hooks=phraseScore(parseLRC('[00:02]We dance in the light, we sing in the night\n[00:06]We love the music\n[00:09]',map.duration),show,map.duration);

test('Every corner of the lyric texture fits the center LCD in all eight stages',()=>{
 for(let id=0;id<8;id++)for(const ratio of [.45,1.1,1.7,2.4,3.5,4.2,7.8]){
  const {x,y,angle,center}=lyricBox(id,ratio);
  assert.ok(x>0&&y>0);
  for(const i of [-x,x])for(const j of [-y,y]){
   // Invert the in-panel rotation and offset to test the actual panel mask.
   const X=Math.cos(angle)*i+Math.sin(angle)*(j+center);
   const Y=-Math.sin(angle)*i+Math.cos(angle)*(j+center);
   assert.ok(Math.abs(X)<1&&Math.abs(Y)<1);
   if([0,1,3].includes(id))assert.ok(Math.hypot(X,Y)<.98);
   if(id===6)assert.ok(Math.abs(X)<.5-.5*Y);
   if(id===7)assert.equal(angle,Math.PI/4);
  }
 }
});

test('The camera approaches once per passage and holds through page changes',()=>{
 assert.equal(lyricFocus([],3),0);
 assert.equal(lyricFocus(show.hooks,0),0);
 assert.ok(lyricFocus(show.hooks,1)<lyricFocus(show.hooks,1.5));
 for(let t=2;t<=9;t+=.125)assert.equal(lyricFocus(show.hooks,t),1);
 assert.equal(lyricFocus(show.hooks,11),0);
});

test('Lyrics use one opaque center panel and retain the speaker occlusion from both sides',()=>{
 const scene=new T.Scene();
 const stage=architecture(scene,uniforms({A:new T.Color(),B:new T.Color(),C:new T.Color()}));
 const role=m=>m.material.uniforms?.role?.value;
 for(const id of [1,2,3,4,5,6,7,0]){
  const f=sample(map,{...show,id},3);
  assert.ok(f.screen.hook.word);
  f.lyricFocus=lyricFocus(show.hooks,f.t);
  stage.update(f);
  scene.updateMatrixWorld(true);
  const targets=[];
  scene.traverseVisible(m=>{if(m.isMesh)targets.push(m)});
  const screens=targets.filter(m=>role(m)!==undefined);
  const centers=screens.filter(m=>![1,2].includes(role(m)));
  assert.equal(centers.length,1);
  const panel=centers[0];
  assert.equal(role(panel),[0,0,3,0,3,3,4,3][id]);
  assert.ok(panel.material.depthTest&&panel.material.depthWrite&&!panel.material.transparent);
  assert.ok(panel.getWorldPosition(new T.Vector3()).z<0);
  if(id!==0)continue;
  for(const side of [0,1,-1]){
   const eye=new T.Vector3(36*side,side?10:9,side?48:52);
   const ray=new T.Vector3((side||1)*7.9,14.1,-1.5).sub(eye).normalize();
   const hits=new T.Raycaster(eye,ray).intersectObjects(targets,false);
   const screen=hits.find(hit=>hit.object===panel);
   assert.ok(screen);
   if(!side)assert.equal(hits[0],screen);
   else{
    assert.equal(hits[0].object.geometry.type,'BoxGeometry');
    assert.ok(hits[0].point.z>3&&hits[0].distance<screen.distance);
   }
  }
 }
});
