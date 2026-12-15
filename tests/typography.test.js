import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lexicon,treatments,typeAt,typeScore,typeSession} from '../plugins/festival/typography.js';
import {arrange,sample} from '../plugins/festival/director.js';
import neuro from '../assets/neuro-score.json' with {type:'json'};
import rising from '../assets/score.json' with {type:'json'};
import patient from '../assets/patient-score.json' with {type:'json'};

test('Display vocabulary has distinct, short uppercase words with explicit letter groups',()=>{
 const words=Object.values(lexicon).flat().map(v=>v.replaceAll('-',''));
 assert.equal(new Set(words).size,words.length);
 assert.equal(words.length,382);
 assert.ok(words.every(w=>/^[A-Z]{3,10}$/.test(w)));
});

test('Signal uses a restrained subset, full beat-timed coverage and no repeated words',()=>{
 const styles=new Set();
 for(const map of [neuro,rising,patient]){
  for(let i=0;i<9;i++){
   const show=arrange(map,i),chapter=show.screens.chapters.find(c=>c.name==='Signal');
   const plan=show.screens.typography;
   if(!chapter){assert.equal(plan,null);continue}
   const {cues}=plan;
   assert.equal(cues[0].at,chapter.at);assert.equal(cues.at(-1).end,chapter.end);
   assert.equal(new Set(cues.map(c=>c.word)).size,cues.length);
   assert.ok(new Set(cues.map(c=>c.style)).size<=3);
   assert.ok(cues.filter(c=>c.style==='Silhouette').length<=1);
   for(const [j,c] of cues.entries()){
    if(j){
     assert.equal(c.at,cues[j-1].end);
     assert.notEqual(c.style,cues[j-1].style);
     assert.ok(map.beats.includes(c.at)||show.lighting.some(l=>l.at===c.at));
     assert.ok(Math.abs(typeAt(plan,c.at-.00001).wall-typeAt(plan,c.at).wall)<.001);
    }
    assert.equal(c.parts.join(''),c.word);assert.ok(c.end>c.at);
    if(c.style==='Relay'){
     assert.ok(c.parts.length>=2);
     for(const [k,t] of c.taps.entries()){
      if(k)assert.ok(map.beats.includes(t));
      assert.equal(typeAt(plan,t).part,k);
     }
    }
    const mid=(c.at+c.end)/2,frame=sample(map,show,mid);
    assert.equal(frame.screen.type.cue.word,c.word);
    assert.equal(sample(map,show,mid,true).screen.type.calm,true);
    sample(map,show,0);
    assert.deepEqual(sample(map,show,mid).screen,frame.screen);
    styles.add(c.style);
   }
  }
 }
 assert.deepEqual(styles,new Set(treatments));
});
test('Adjacent recordings avoid the prior two word sets and replay keeps the same words',()=>{
 const session=typeSession(),songs=[1,2,3,4,5].map(seed=>({...neuro,seed}));
 const prior=[];
 for(const map of songs){
  const show=arrange(map),next=session(map,show).screens.typography.cues.map(x=>x.word);
  assert.ok(!prior.slice(-2).flat().some(w=>next.includes(w)));
  prior.push(next);
 }
 assert.deepEqual(session(songs[0],arrange(songs[0])).screens.typography.cues.map(c=>c.word),prior[0]);
});
test('Long sets recycle only after a full deck, and the rhythm is stable on random access',()=>{
 const map={...rising,beats:[],duration:3600};
 const plan=typeScore(map,{at:0,end:map.duration},[]);
 const first=plan.cues.findIndex(c=>c.cycle===1);
 assert.equal(first,382);
 for(const [i,cue] of plan.cues.entries()){
  assert.equal(typeAt(plan,cue.at).cue,cue);
  assert.ok(!plan.cues.slice(Math.max(0,i-32),i).some(c=>c.word===cue.word));
 }
 assert.equal(typeAt(plan,3600),null);
});
