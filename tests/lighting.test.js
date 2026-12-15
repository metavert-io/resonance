import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rate,analyze,Hz} from '../plugins/festival/music.js';
import {arrange,sample} from '../plugins/festival/director.js';
import {beamPose,lightingAt,lightScore} from '../plugins/festival/lighting.js';
import rising from '../assets/score.json' with {type:'json'};
import neuro from '../assets/neuro-score.json' with {type:'json'};
import patient from '../assets/patient-score.json' with {type:'json'};

// Original PCM with a regular pulse and a sustained note entering off-grid.
function passage(start=0,stop=20){
 return analyze(Float32Array.from({length:rate*20},(_,i)=>{
  const t=i/rate,beat=(i%6000)/rate;
  return .22*Math.sin(2*Math.PI*453*t)*Math.exp(-beat*20)+
   (t>=start&&t<stop?.7*Math.sin(2*Math.PI*80*t):0);
 }));
}
test('A steady sound with a repeated click does not merit a blackout or a reveal',()=>{
 const score=arrange(passage());
 assert.deepEqual(score.lighting,[]);assert.deepEqual(score.reveals,[]);
 const silent=analyze(new Float32Array(rate*6));
 assert.deepEqual(lightScore(silent),[]);
 assert.equal(lightingAt(silent,[],1).kick,0);
});
test('The director follows displaced attacks in previously unseen audio',()=>{
 for(const [start,stop] of [[9.34,15],[11.78,16.8]]){
  const map=passage(start,stop),score=arrange(map);
  assert.equal(map.bpm,120);
  const [on,off]=score.lighting;
  assert.equal(on.kind,'return');assert.equal(off.kind,'break');
  assert.ok(Math.abs(on.at-start)<=1/Hz);
  assert.ok(Math.abs(off.at-stop)<=1/Hz);
  assert.equal(score.reveals[0].at,on.at);
  assert.equal(sample(map,score,on.at-.06).lights.visibility,0);
  assert.ok(sample(map,score,on.at).lights.punch>.8);
  assert.ok(sample(map,score,on.at+.12).lights.punch<.8);
  assert.ok(sample(map,score,off.at+.3).lights.dip>.5);
 }
});
test('A transposed sustained note can move a sweep without generating a drop',()=>{
 const map=passage(),lanes=map.lanes.map(()=>Array(Hz*20).fill(108));
 const notes=lanes[0].map((_,i)=>i<Hz*8?4:7);
 const cues=lightScore({...map,notes,lanes});
 assert.equal(cues.length,1);assert.equal(cues[0].kind,'harmony');
 assert.ok(Math.abs(cues[0].at-8)<.3);assert.equal(cues[0].dark,0);
});
test('Kick and bright percussion affect separate fixture envelopes',()=>{
 const lanes=Array.from({length:5},()=>Array(100).fill(0));
 lanes[0].fill(240,10,16);lanes[2][51]=lanes[3][50]=245;
 const read=t=>lightingAt({lanes},[],t);
 assert.ok(read(.2).kick>.9&&read(.2).spark===0);
 assert.ok(read(.4).kick<.3);
 assert.ok(read(1).spark>.9&&read(1).kick===0);
});
test('Patient Uplift gets its own arrangement, tempo and delayed payoffs',()=>{
 const show=arrange(patient);
 assert.equal(show.name,'Verdigris');assert.equal(patient.bpm,130);
 assert.ok(Math.abs(patient.duration-264.77)<.05);
 assert.ok(show.lighting.some(c=>c.kind==='harmony'));
 assert.ok(show.lighting.some(c=>c.dark&&Math.abs(c.at-156.66)<.06));
 assert.ok(show.lighting.some(c=>c.dark&&Math.abs(c.at-245.26)<.06));
});
for(const map of [rising,neuro,patient]){
 const show=arrange(map);
 test(show.name+' returns on attacks, with spaced blackouts and a calm alternative',()=>{
  const gaps=show.lighting.filter(c=>c.dark);
  assert.ok(gaps.length>=2&&gaps.length<=Math.ceil(map.duration/85));
  assert.equal(new Set(gaps.map(c=>c.move)).size,gaps.length);
  assert.equal(new Set(gaps.map(c=>c.shift)).size,gaps.length);
  for(const [i,c] of show.lighting.entries()){
   const prev=show.lighting[i-1];
   if(prev)assert.ok(prev.at+prev.tail<=c.at-c.lead);
   assert.ok(c.lead>0&&c.tail>0&&c.at<map.duration);
   for(const t of [c.at-c.lead,c.at-.08,c.at,c.at+c.period*.41,c.at+c.tail]){
    const calm=sample(map,show,t,true).lights;
    assert.equal(calm.visibility,1);assert.equal(calm.punch,0);
    assert.ok(calm.weight<=.12&&calm.wash<=.44);
    assert.ok(Object.values(calm).every(x=>typeof x!=='number'||Number.isFinite(x)));
   }
  }
  for(const [i,c] of gaps.entries()){
   assert.ok(c.dark>=.18&&c.dark<=.54&&c.bass>.2);
   if(i)assert.ok(c.at-gaps[i-1].at>=32);
   const at=t=>sample(map,show,t).lights;
   assert.equal(at(c.at-c.dark-.01).visibility,1);
   assert.equal(at(c.at-.02).visibility,0);
   assert.equal(at(c.at).visibility,1);
   assert.equal(at(c.at).wash,1);
   assert.ok(at(c.at).punch>.75);
   const aim=t=>beamPose(at(t),1,.5,.25,0,20);
   const [x0,y0]=aim(c.at),[x1,y1]=aim(c.at+c.period);
   if(c.move==='Launch')assert.ok(y1-y0>30);
   if(c.move==='Downbeat')assert.ok(y0-y1>30);
   if(c.move==='Split')assert.ok(x1-x0>40);
   assert.ok(![2,4,5].includes(sample(map,show,c.at).cut.mode));
  }
  assert.ok(show.reveals.every(r=>show.lighting.some(c=>c.at===r.at&&c.effect===r.effect)));
 });
}
