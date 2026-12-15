import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrange,sample} from '../plugins/festival/director.js';
import {scenes,screenScore,screensAt,projectPanel} from '../plugins/festival/screens.js';
import {ballAt,crowdScore,gravity,drag} from '../plugins/festival/encore.js';
import {highlights,clipSeconds} from '../web/reel.js';
import {analyze,rate} from '../plugins/festival/music.js';
import rising from '../assets/score.json' with {type:'json'};
import neuro from '../assets/neuro-score.json' with {type:'json'};
import patient from '../assets/patient-score.json' with {type:'json'};

const songs=[rising,neuro,patient],plans=songs.map(map=>arrange(map));
test('The three original screen stories have different content and pacing',()=>{
 assert.deepEqual(plans.map(s=>s.screens.chapters.map(c=>c.name)),[
  ['Arpeggio','Cathedral','Supernova'],['Shutters','Signal','Quicksilver'],['Horizon','Orbital']]);
 assert.ok(Math.abs(plans[2].screens.chapters[1].at-127.06)<.03);
 assert.deepEqual(plans.map(s=>s.crowd?.kind),['balls','confetti',undefined]);
});
test('Every radical change lands on a real return and most cues keep the current scene',()=>{
 const seen=new Set();
 for(const map of songs)for(let edition=0;edition<9;edition++){
  const show=arrange(map,edition),{chapters,reprise}=show.screens;
  assert.ok(chapters.length<=3);
  assert.equal(chapters[0].at,0);assert.equal(chapters.at(-1).end,map.duration);
  assert.ok(chapters.length-1<show.lighting.filter(c=>c.kind==='return').length);
  for(const [i,c] of chapters.entries()){
   seen.add(c.name);if(!i)continue;
   assert.equal(c.at,chapters[i-1].end);
   assert.ok(show.lighting.some(e=>e.kind==='return'&&e.at===c.at));
   assert.equal(sample(map,show,c.at-.001).screen.index,i-1);
   assert.equal(sample(map,show,c.at).screen.index,i);
   assert.equal(sample(map,show,c.at).cut.mode,0);
   assert.ok(sample(map,show,c.at-.2).screen.quiet>.9);
   assert.equal(sample(map,show,c.at,true).screen.gain,0);
   assert.equal(sample(map,show,c.at+.4,true).screen.wave,-1);
  }
  if(reprise){
   assert.equal(reprise.id,sample(map,show,reprise.source).screen.id);
   assert.ok(sample(map,show,reprise.at+2).screen.echo>.98);
  }
 }
 assert.deepEqual(seen,new Set(scenes));
});
test('A new PCM file moves the screen change with an off-grid bass entry',()=>{
 for(const at of [19.38,26.12]){
  const data=Float32Array.from({length:rate*48},(_,i)=>{
   const t=i/rate;
   return .18*Math.cos(t*2*Math.PI*367)*Math.exp(-13*(t%.5))+
    (t<at?0:.52*Math.sin(t*2*Math.PI*73));
  });
  const m=analyze(data),s=arrange(m);
  assert.equal(s.screens.chapters.length,2);
  assert.ok(Math.abs(s.screens.chapters[1].at-at)<.05);
  assert.equal(s.crowd,null);
 }
});
test('Short or unchanging material can play without any screen replacement',()=>{
 for(const duration of [8,90,250]){
  const score=screenScore({...patient,duration},[]);
  assert.equal(score.chapters.length,1);assert.equal(score.reprise,null);
 }
});
test('A moving viewer sees one continuous projected point at different panel depths',()=>{
 for(const eye of [[0,7,60],[27,12,35],[-10,9,28]]){
  for(const ratio of [.72,1.07,1.17]){
   const target=[5,9,-1.5];
   const p=target.map((v,i)=>eye[i]+ratio*(v-eye[i]));
   projectPanel(p,eye,-1.5).forEach((x,i)=>assert.ok(Math.abs(x-target[i])<1e-6));
  }
 }
});
test('Projection, melody and screen state reconstruct exactly after seeking',()=>{
 for(const [i,map] of songs.entries()){
  const score=plans[i].screens;
  const fn=t=>screensAt(map,score,t,Math.floor(t*map.bpm/60));
  const before=fn(50);
  for(let t=map.duration;t>=0;t-=.31){
   const s=fn(t);
   for(const k of ['gain','quiet','echo','progress','panorama','burst'])assert.ok(s[k]>=0&&s[k]<=1,k);
   assert.equal(s.pitch.length,8);assert.ok(s.pitch.every(x=>x>=0&&x<=1));
  }
  assert.deepEqual(before,fn(50));
 }
});
test('Awards at most one optional crowd effect, never in reduced motion',()=>{
 let count=0;
 for(let edition=0;edition<55;edition++){
  const c=crowdScore(neuro,plans[1].lighting,plans[1].screens,edition);
  if(!c)continue;
  count++;
  assert.ok(c.at+c.length<neuro.duration);
  assert.ok(plans[1].screens.chapters.every(ch=>Math.abs(ch.at-c.at)>c.length));
  const plan={...plans[1],crowd:c};
  assert.equal(sample(neuro,plan,c.at+.8).celebration,c);
  assert.equal(sample(neuro,plan,c.at+.8,true).celebration,null);
  assert.equal(sample(neuro,plan,c.at+c.length).celebration,null);
 }
 assert.ok(count>0&&count<=10);
});
test('Inflatables make beat-timed contacts with buoyancy, drag and short passes',()=>{
 const cue=plans[0].crowd;
 for(const path of cue.paths){
  assert.ok(path.events.length>=5);
  for(const [i,e] of path.events.entries()){
   if(!i)continue;
   assert.ok(rising.beats.some(b=>Math.abs(cue.at+e.time-b)<.001));
   const t=(path.events[i-1].time+e.time)/2;
   const pose=ballAt(path,t);
   const g=(ballAt(path,t+.01).y+ballAt(path,t-.01).y-2*pose.y)/.0001;
   const vy=(ballAt(path,t+.01).y-ballAt(path,t-.01).y)/.02;
   assert.ok(Math.abs(g+gravity+drag*vy)<.0001);
   const a=path.events[i-1],dt=e.time-a.time;
   assert.ok(Math.hypot(a.x-e.x,a.z-e.z)/dt<3.25);
   assert.ok(dt>=1.95&&dt<=2.86);
   assert.ok(ballAt(path,t).y<8);
   assert.ok(Math.abs(ballAt(path,e.time).x-e.x)<1e-6);
   assert.ok(pose.y>path.radius+3);
   if(i<path.events.length-1){
    const a=ballAt(path,e.time-.00001),b=ballAt(path,e.time+.00001);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.001);
   }
  }
  assert.equal(ballAt(path,cue.length+.1),null);
 }
});
test('The highlights edit covers each reveal and both crowd effects with valid audio bounds',()=>{
 const clips=highlights(songs.map(map=>({map})));
 assert.equal(clips.length,9);
 assert.deepEqual(clips.slice(4,6).map(x=>x.move),['Theme','Theme return']);
 assert.ok(clips.every(c=>c.start>=0&&c.start+clipSeconds<=c.track.map.duration));
 assert.equal(clips.at(-1).move,'Orbital');
});
