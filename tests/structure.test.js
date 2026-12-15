import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze,arrangementSeed,rate} from '../plugins/festival/music.js';
import {mono48,to12k} from '../plugins/festival/resample.js';
import {arrange,sample} from '../plugins/festival/director.js';
import {ending,minimumSpan,finishAt} from '../plugins/festival/finale.js';
import {findThemes} from '../plugins/festival/memory.js';
import {highlights} from '../web/reel.js';
import {proofShots} from '../web/proofs.js';
import tracks from '../assets/tracks.json' with {type:'json'};
const songs=tracks.map(t=>({...t,map:JSON.parse(readFileSync('assets/'+t.score))}));
function box(name,data){
 const header=Buffer.alloc(8);
 header.writeUInt32BE(8+data.length);header.write(name,4);
 return Buffer.concat([header,Buffer.from(data)]);
}
test('MP4 metadata does not reseed a performance, media changes do',()=>{
 const song=(title,media)=>Buffer.concat([box('ftyp','M4A '),box('moov',title),box('mdat',media)]);
 const a=arrangementSeed(song('One','audio'));
 assert.equal(a,arrangementSeed(song('Longer title','audio')));
 assert.notEqual(a,arrangementSeed(song('One','music')));
 const bad=song('One','audio');bad.writeUInt32BE(1,12);
 assert.doesNotThrow(()=>arrangementSeed(bad));
});
test('Identical front-channel downmix, DC response, pass band and rejection of aliasing',()=>{
 const wave=hz=>Float32Array.from({length:48000},(_,i)=>Math.cos(2*Math.PI*hz*i/48000));
 const a=wave(1100),b=wave(9000);
 const rms=x=>Math.sqrt(x.slice(30,-30).reduce((s,y)=>s+y*y,0)/(x.length-60));
 const mono=mono48({sampleRate:48000,numberOfChannels:2,length:48000,getChannelData:c=>c?b:a});
 assert.ok(Math.abs(rms(to12k(mono))-.35355)<.002);
 assert.ok(rms(to12k(b))<.001);
 assert.ok(Math.abs(rms(to12k(wave(0)))-1)<.001);
 assert.deepEqual(to12k(a),to12k(mono48({sampleRate:48000,numberOfChannels:1,length:a.length,getChannelData:()=>a})));
});
function phraseMap(mode='ABA'){
 const line=[0,5,3,5,9,2,4,7,10,7,5,3,8,7,2,4];
 const lane=Array(112*25).fill(182);
 return {duration:56,seed:17,confidence:.92,bpm:120,tone:{low:.58,high:.15},events:[],
  lanes:[lane,lane,lane,lane,lane],beats:Array.from({length:112},(_,i)=>i*.5),
  notes:lane.map((_,i)=>{
   const k=Math.floor(i/25);
   if(mode==='loop')return line[k%16];
   if(k>=8&&k<24)return line[k-8];
   if(k>=72&&k<88)return mode==='ABA'?line[k-72]:line[87-k];
   return 6;
  })};
}
test('A returning 16-beat phrase must disappear and match in pitch order',()=>{
 const a=phraseMap(),matches=findThemes(a);
 assert.ok(matches.some(x=>Math.abs(x.at-x.source-32)<.1&&x.similarity>.98));
 assert.deepEqual(findThemes(phraseMap('loop')),[]);
 assert.deepEqual(findThemes(phraseMap('reverse')),[]);
 assert.deepEqual(findThemes({...a,confidence:0}),[]);
});
test('The same motif reappears with the source notes, survives a seek, and leaves the other show alone',()=>{
 const chosen=songs.map(({map})=>arrange(map).screens.reprise);
 assert.deepEqual(chosen.map(Boolean),[true,false,true]);
 for(const {map} of songs){
  const show=arrange(map),m=show.screens.reprise;
  if(!m)continue;
  const original=sample(map,show,m.source+2),repeat=sample(map,show,m.at+2);
  assert.deepEqual(repeat.screen.theme.notes,original.screen.theme.notes);
  assert.equal(original.screen.echo,0);assert.ok(repeat.screen.echo>.99);
  assert.ok(sample(map,show,m.at+2,true).screen.echo<.6);
  assert.equal(sample(map,show,m.source+m.sourceLength+1).screen.theme,null);
  assert.equal(sample(map,show,m.at+m.length+1).screen.theme,null);
  assert.deepEqual(sample(map,show,m.at+2),repeat);
 }
});
test('Leave short final accents to the lights. Respect digital silence and reduced motion.',()=>{
 const m=phraseMap();
 m.events=[{at:54.1,rise:.68,weight:.92}];
 const s=arrange(m);
 assert.deepEqual(s.reveals,[]);
 assert.equal(s.finale.mode,'Blackout');
 assert.equal(finishAt(s.finale,56,false),0);
 assert.ok(finishAt(s.finale,55.8,true)<.1);
 assert.equal(finishAt(s.finale,55.8,false),1);
 m.lanes[4].fill(0,50*50);
 assert.equal(ending(m).end,50);
 m.lanes[4]=m.lanes[4].map((v,i)=>v*Math.max(0,Math.min(1,(2500-i)/200)));
 assert.equal(ending(m).mode,'Dissolve');
});
test('All planned reveals fit their ending, and all reduced-motion fades are monotone',()=>{
 for(const {map} of songs){
  const shows=Array.from({length:8},(_,i)=>arrange(map,i));
  for(const show of shows){
   for(const r of show.reveals){
    assert.ok(r.length>=minimumSpan[r.effect]);assert.ok(r.at+r.length<=show.finale.end+1e-5);
   }
   for(let t=map.duration-6;t<=map.duration;t+=.1)
    assert.ok(finishAt(show.finale,t,true)>=finishAt(show.finale,t+.02,true));
   assert.equal(sample(map,show,map.duration).finish,0);
  }
  for(const kind of ['looks','cues','screens'])
   assert.ok(proofShots(map,shows,kind).every(([i,t])=>shows[i]&&t>=0&&t<=map.duration));
 }
 const edit=highlights(songs);assert.ok(edit.find(c=>c.move==='Inflatables').start>edit.find(c=>c.move==='Inflatables').show.crowd.at);
});

// Original PCM fixtures exercise arrangements with no supplied score.
const synth=(length,signal)=>analyze(Float32Array.from({length:rate*length},(_,i)=>signal(i/rate)));
const sine=(hz,t)=>Math.sin(2*Math.PI*hz*t);
test('Free ambient wash leaves space and does not trigger a hard stop or a crowd event',()=>{
 const map=synth(44,t=>(.22+.07*sine(.047,t))*(sine(312,t)+.42*sine(467,t)));
 const s=arrange(map);
 assert.equal(s.crowd,null);assert.equal(s.soft,true);assert.equal(s.screens.reprise,null);
 assert.notEqual(s.finale.mode,'Blackout');assert.ok(s.lighting.every(c=>!c.dark));
});
test('Orchestral-style swells follow a continuous crescendo with a decaying coda',()=>{
 const map=synth(48,t=>Math.min(1,t/28,(48-t)/7)*(.14*sine(110,t)+.24*sine(330,t)+.17*sine(494,t)+.13*sine(659,t)));
 const s=arrange(map);
 assert.equal(s.finale.mode,'Dissolve');
 assert.ok(!s.lighting.some(c=>c.dark));assert.equal(s.crowd,null);
});
test('Syncopated half-time groove resolves a 96 BPM pulse and follows a bass dropout',()=>{
 const map=synth(48,t=>{
  const beat=t/.625,u=beat%1;
  const kick=.66*sine(65,t)*Math.exp(-15*u);
  const hats=.08*sine(4100,t)*Math.exp(-25*(u%.5));
  const snare=Math.floor(beat)%2?.28*sine(365,t)*Math.exp(-13*u):0;
  const sub=.35*sine(49,t)*Math.exp(-6*((u+.23)%1));
  return hats+snare+((t<18||t>=25)?kick+sub:0);
 });
 assert.ok(Math.abs(map.bpm-96)<2,map.bpm);
 const plan=arrange(map);
 assert.ok(plan.lighting.some(c=>Math.abs(c.at-25)<.13));
});
test('An abrupt change from 100 to 150 BPM alters the local beat grid',()=>{
 const m=synth(56,t=>.55*sine(170,t)*Math.exp(-29*((t<28?t:t-28)%(t<28?.6:.4))));
 function tempo(lo,hi){
  const beats=m.beats.filter(t=>lo<t&&t<hi);
  return (beats.length-1)*60/(beats.at(-1)-beats[0]);
 }
 assert.ok(Math.abs(tempo(3,23)-100)<2);
 assert.ok(Math.abs(tempo(34,53)-150)<2);
});
