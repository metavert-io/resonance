import {test} from 'node:test';
import assert from 'node:assert/strict';
import {embeddedLyrics} from '../web/lyrics.js';
import {wrapPhrase} from '../web/letters.js';
import {displayPhrase,parseLRC,phraseScore,hookAt,tagRows,stageText} from '../plugins/festival/hooks.js';
import {arrange,sample} from '../plugins/festival/director.js';
import neuro from '../assets/neuro-score.json' with {type:'json'};

const plan={seed:12,screens:{chapters:[{at:0}]},finale:{start:57}};
const source='[00:02]We dance in the light, we sing in the night\n[00:06]We love the music\n[00:08]We love the music\n[00:10]Unreviewed line\n[00:12]';
const rows=parseLRC(source,60);
const cues=phraseScore(rows,plan,60);

test('Phrases keep lyric order across screens and a returning refrain remains legible',()=>{
 const pages=cues.flatMap(b=>b.lines);
 assert.equal(pages.length,5);
 assert.deepEqual(pages.slice(0,4).map(p=>p.word),['WE DANCE IN THE LIGHT','WE SING IN THE NIGHT','WE LOVE THE MUSIC','WE LOVE THE MUSIC']);
 assert.equal(pages[0].end,pages[1].at);
 assert.equal(pages[1].end,6);
 assert.ok(pages.slice(0,4).every(p=>p.end-p.at>=1.35&&p.wide));
 assert.notEqual(pages[2].styleId,pages[3].styleId);
 assert.equal(hookAt(cues,9.9).word,'WE LOVE THE MUSIC');
 assert.equal(hookAt(cues,10).type,null);
 assert.equal(hookAt(cues,12),null);
 assert.deepEqual(cues,phraseScore(rows,plan,60));
 for(const p of pages.filter(x=>x.word)){
  const lines=wrapPhrase(p.word,x=>x.length);
  assert.equal(lines.join(' '),p.word);
  assert.ok(lines.length<=2);
 }
});

test('A rejected word or a conflicting timestamp withholds the entire line before any splitting',()=>{
 const root=String.fromCharCode(110,105,103,103);
 for(const token of [root+'er',root+'a',root+'as','f***','unreviewed','L1GHT','L\u200bIGHT','<script>','[stage]']){
  const bad=parseLRC('[00:02]We dance in the light, we sing '+token+' in the night',60);
  assert.equal(bad[0].word,null);
  assert.ok(!bad[0].words);
  assert.deepEqual(phraseScore(bad,plan,60),[]);
  assert.equal(displayPhrase('THE LIGHT '+token.toUpperCase()),null);
 }
 const [conflict]=parseLRC('[00:01]we love the light\n[00:01]unreviewed',60);
 assert.equal(conflict.word,null);
 assert.ok(!conflict.words);
 for(const invalid of ['TWO  LIGHTS','LIGHT\nBLUE','light','THIS IS','LIGHT '.repeat(8)+'LIGHT'])assert.equal(displayPhrase(invalid),null);
 const edited=structuredClone(cues),line=edited[0].lines[0];
 line.word='UNREVIEWED';line.parts=[line.word];
 assert.equal(stageText(line),null);
 assert.equal(hookAt(edited,3).type,null);
});

test('Timed phrases reserve room for reveals and a short lead-in ends before the screen transition',()=>{
 const s={...plan,screens:{chapters:[{at:0},{at:6,lead:1}]},crowd:{at:8,length:4}};
 const c=phraseScore(rows,s,60);
 assert.ok(!hookAt(c,5));
 assert.ok(!hookAt(c,8.8));
 assert.deepEqual(phraseScore([],plan,60),[]);
 const show=arrange(neuro);
 const actual=phraseScore(rows,show,neuro.duration);
 const base=sample(neuro,show,3);
 for(const calm of [false,true]){
  const frame=sample(neuro,{...show,hooks:actual},3,calm);
  assert.equal(frame.screen.type.cue.word,'WE DANCE IN THE LIGHT');
  assert.equal(frame.screen.type.calm,calm);
  assert.equal(frame.cut.mode,0);
  assert.equal(frame.screen.panorama,1);
 }
 assert.deepEqual(sample(neuro,{...show,hooks:[]},3).screen,base.screen);
});

function id3(text){
 const raw=Buffer.concat([Buffer.from([1,101,110,103,255,254,0,0]),Buffer.from('\ufeff'+text+'\0','utf16le')]);
 const h=Buffer.alloc(20);h.write('ID3');h[3]=3;
 const length=raw.length+10;h[8]=length>>7;h[9]=length&127;
 h.write('USLT',10);h.writeUInt32BE(raw.length,14);
 return Uint8Array.from(Buffer.concat([h,raw])).buffer;
}
function box(name,...data){
 const head=Buffer.alloc(8);
 head.write(name,4,'latin1');
 const bytes=Buffer.concat([head,...data]);bytes.writeUInt32BE(bytes.length);
 return bytes;
}
function mp4(text){
 const data=box('data',Buffer.from([0,0,0,1,0,0,0,0]),Buffer.from(text));
 return Uint8Array.from(Buffer.concat([box('ftyp'),box('moov',box('udta',box('meta',Buffer.alloc(4),box('ilst',box('©lyr',data)))))] )).buffer;
}

test('Embedded ID3 USLT and MP4 lyrics are read locally, timed lyrics take priority and plain tags follow beats',()=>{
 const map={duration:60,beats:Array.from({length:120},(_,i)=>i/2)};
 const words='[Chorus]\nLove the music\nUnreviewed text\nWe dance together\nWe dance together';
 for(const make of [id3,mp4]){
  assert.equal(embeddedLyrics(make(words)),words);
  const quotes=tagRows(embeddedLyrics(make(words)),map);
  assert.equal(quotes.length,2);
  assert.ok(quotes.every(q=>q.untimed&&map.beats.includes(q.at)));
  assert.ok(!JSON.stringify(quotes).includes('Unreviewed'));
  const cards=phraseScore(quotes,plan,60).flatMap(b=>b.lines);
  assert.deepEqual(cards.map(c=>c.word),['LOVE THE MUSIC','WE DANCE TOGETHER']);
  assert.deepEqual(tagRows(embeddedLyrics(make(source)),map),rows);
  assert.equal(embeddedLyrics(make(words).slice(0,-5)),'');
 }
 assert.equal(embeddedLyrics(new ArrayBuffer(0)),'');
 assert.deepEqual(tagRows(words,{...map,beats:[]}),[]);
});
