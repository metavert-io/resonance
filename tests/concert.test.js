import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze,recordingId,rate} from '../plugins/festival/music.js';
import {arrange,sample} from '../plugins/festival/director.js';
import {laserScan,travel,rigPose} from '../plugins/festival/rig.js';
import score from '../assets/score.json' with {type:'json'};
const house=arrange(score);
function clickTrack(bpm,hz=82,seconds=18){
 const beat=Math.round(rate*60/bpm);
 return Float32Array.from({length:rate*seconds},(_,i)=>{
  const a=i%beat;return a<700?Math.sin(2*Math.PI*a*hz/rate)*Math.exp(-a*.006):0;
 });
}
test('The recording ID is tied to the audio bytes, independent of its path',()=>{
 const a=readFileSync('assets/Rising Arpeggiators.m4a');
 const [first]=JSON.parse(readFileSync('assets/tracks.json'));
 assert.equal(recordingId(a),first.sourceId);assert.notEqual(recordingId(a.subarray(1)),first.sourceId);
 assert.equal(first.showSeed,score.seed);
});
for(const rate of [90,100,120,135,150]){
 test('Pulse tracker resolves '+rate+' BPM',()=>{
  const m=analyze(clickTrack(rate));
  assert.ok(Math.abs(m.bpm-rate)<3,m.bpm);assert.ok(m.confidence>.62);
  assert.ok(m.beats.every((x,i)=>i===0||x>m.beats[i-1]));
 });
}
test('Empty, silent and sub-beat audio',()=>{
 assert.throws(()=>analyze([]),/Empty/);
 for(const n of [1,128,12000,96000]){
  const map=analyze(new Float32Array(n)),s=arrange(map);
  assert.equal(s.soft,true);assert.equal(s.reveals.length,0);
  for(const t of [0,map.duration*.5,map.duration])assert.ok(Number.isFinite(sample(map,s,t).beat));
 }
});
test('Songs of different timbres produce different motion and laser density',()=>{
 const one=arrange(analyze(clickTrack(120,50,80))),two=arrange(analyze(clickTrack(120,1700,80)));
 assert.notEqual(one.soft,two.soft);assert.notEqual(one.name,two.name);
 assert.ok(two.sections.filter(s=>s.laser>=0).length<one.sections.filter(s=>s.laser>=0).length);
});
test('Built-in uses three different reveals aligned with the measured returns',()=>{
 assert.equal(house.name,'Parallax');
 assert.equal(house.reveals.length,3);
 const expected=[61.91,128.21,171.15];
 for(const [i,e] of house.reveals.entries()){
  assert.ok(Math.abs(e.at-expected[i])<.06);
  assert.ok(sample(score,house,e.at-.18).build>.9);
  assert.equal(sample(score,house,e.at).impact,1);
  assert.equal(sample(score,house,e.at+e.length+.01).opening,0);
 }
});
test('Eight consecutive shows each use a strict subset of the vocabulary',()=>{
 const plans=Array.from({length:8},(_,i)=>arrange(score,i));
 assert.equal(new Set(plans.map(s=>s.id)).size,8);
 assert.equal(new Set(plans.map(s=>s.reveals.map(e=>e.effect).join())).size,8);
 const all=new Set();
 for(const show of plans){
  const names=show.reveals.map(r=>r.effect);
  assert.equal(new Set(names).size,names.length);assert.ok(names.length<=3);
  names.forEach(n=>all.add(n));
  assert.ok(new Set(show.sections.map(s=>s.face)).size<=3);
  assert.ok(new Set(show.sections.map(s=>s.laser)).size<=3);
  assert.ok(show.sections.some(s=>s.laser<0));
 }
 assert.ok(all.size>=8);
});
test('Stable score after seeking, cue coverage and finite values',()=>{
 for(let i=0;i<12;i++){
  const show=arrange(score,i);assert.deepEqual(show,arrange(score,i));
  for(const list of [show.sections,show.cuts]){
   assert.equal(list[0].t,0);assert.equal(list.at(-1).end,score.duration);
   list.forEach((s,k)=>{assert.ok(s.end>s.t);if(k)assert.equal(s.t,list[k-1].end)});
  }
  const expected=sample(score,show,130.23);
  for(let t=score.duration;t>0;t-=.147){
   const f=sample(score,show,t);assert.ok(f.s.t<=t&&t<=f.s.end);
   for(const x of Object.values(f))if(typeof x==='number')assert.ok(Number.isFinite(x));
  }
  assert.deepEqual(sample(score,show,130.23),expected);
 }
});
test('Reduced motion attenuates beat response',()=>{
 const t=score.beats[12];
 assert.ok(sample(score,house,t,true).force<sample(score,house,t).force);
});
test('Kinetic panel travel stays within the configured velocity and acceleration limits',()=>{
 let x=0,v=0;const dt=.002;
 for(let i=0;i<2700;i++){
  const d=travel(i*dt,2.6),vel=(d-x)/dt;
  assert.ok(vel<=2.101&&vel>=-1e-8&&Math.abs((vel-v)/dt)<5.01);
  x=d;v=vel;
 }
 assert.equal(x,2.6);
 for(let k=0;k<24;k++)for(let i=0;i<4;i++){
  const p=rigPose(k,24,4,i,3);assert.ok(p.height>=0&&p.height<=3);
 }
});
test('Five different scan paths stay on the projection field',()=>{
 const paths=new Set();
 for(let mode=0;mode<5;mode++){
  const samples=Array.from({length:65},(_,k)=>laserScan(mode,k/64,1.2));
  paths.add(JSON.stringify(samples));assert.ok(samples.flat().every(v=>Math.abs(v)<=1.001));
 }
 assert.equal(paths.size,5);
});
test('Standalone HTML includes playback audio and worker, without network scripts',()=>{
 const html=readFileSync('dist/index.html','utf8');
 assert.ok(html.includes(readFileSync('assets/playback.m4a').toString('base64').slice(0,170)));
 assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+href=/);assert.ok(html.includes('new Worker('));
});
test('Each built-in track has a unique recording, score, waveform and complete offline playback copy',()=>{
 const tracks=JSON.parse(readFileSync('assets/tracks.json'));
 const html=readFileSync('dist/index.html','utf8');
 assert.deepEqual(tracks.map(t=>t.id),['rising','neuro','patient']);
 const seeds=new Set(),waves=new Set();
 for(const track of tracks){
  const map=JSON.parse(readFileSync('assets/'+track.score));
  assert.equal(map.seed,track.showSeed);
  assert.equal(track.sourceId,recordingId(readFileSync('assets/'+track.title+'.m4a')));
  assert.ok(html.includes(track.title));
  assert.ok(html.includes(readFileSync('assets/'+track.audio).toString('base64')));
  assert.equal(map.wave.length,1200);
  assert.ok(map.beats.at(-1)<=map.duration);
  seeds.add(map.seed);waves.add(JSON.stringify(map.wave));
 }
 assert.equal(seeds.size,tracks.length);assert.equal(waves.size,tracks.length);
});
test('Neuro Festival Mainstage follows the fast beat through the breaks',()=>{
 const map=JSON.parse(readFileSync('assets/neuro-score.json'));
 assert.ok(Math.abs(map.duration-206.4)<.05);
 assert.equal(map.bpm,174);
 for(let i=1;i<map.beats.length;i++){
  const interval=map.beats[i]-map.beats[i-1];
  assert.ok(interval>.26&&interval<.45,'Unstable pulse at '+map.beats[i]);
 }
});
test('The second built-in has separate scenery and effects, with a complete final cue',()=>{
 const map=JSON.parse(readFileSync('assets/neuro-score.json')),plan=arrange(map);
 assert.equal(plan.name,'Solstice');
 assert.notDeepEqual(plan.palette,house.palette);
 const first=new Set(house.reveals.map(r=>r.effect));
 assert.equal(plan.reveals.length,3);
 for(const cue of plan.reveals){
  assert.ok(!first.has(cue.effect));
  assert.ok(cue.at+cue.length<=map.duration+.00001);
 }
 assert.equal(plan.cuts.at(-1).end,map.duration);
 assert.equal(sample(map,plan,map.duration).opening,0);
});
