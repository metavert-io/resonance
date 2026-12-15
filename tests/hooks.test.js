import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateRawSync} from 'node:zlib';
import {cleanTitle,displayWord,lyricWord,parseLRC,hookScore,hookAt} from '../plugins/festival/hooks.js';
import {arrange,sample} from '../plugins/festival/director.js';
import {lexicon} from '../plugins/festival/typography.js';
import {localEntries} from '../web/album.js';
import neuro from '../assets/neuro-score.json' with {type:'json'};

test('A single unreviewed token rejects the entire line, including disguised variants',()=>{
 const root=String.fromCharCode(110,105,103,103);
 const variant=root+'a';
 const unreviewed=['unreviewed',root+'er',variant,root+'as',root+'ers','n****',[...variant].join('.'),
  String.fromCharCode(102,117,99,107),'f***','sh!t',variant.replace('i','1').replace('a','4'),
  [...variant].join(' '),variant.replace('i','\u200bi'),variant.replace('i','\u0456'),
  '<img>','[Verse]','wi\u202eld','ＫＩＤＳ','未知','👀','★','__','\u0000'];
 for(const token of unreviewed){
  assert.equal(lyricWord('Light '+token.toUpperCase()+' now'),null);
  assert.equal(lyricWord('Light '+token+' now'),null);
  assert.equal(displayWord(token.toUpperCase()),null);
  assert.equal(cleanTitle('Light '+token,'04'),'Local track 04');
 }
 assert.equal(cleanTitle('we love music','05'),'05 We Love Music');
 assert.equal(cleanTitle('!!','<img>'),'Local track');
 assert.equal(lyricWord("We’re dancing!"),'DANCING');
 assert.equal(lyricWord('and the'),null);
 assert.equal(lyricWord('A'.repeat(420)),null);
 assert.equal(displayWord('LIGHT '),null);
 for(const w of Object.values(lexicon).flat()){
  const word=w.replaceAll('-','');
  assert.equal(displayWord(word),word);
 }
});

test('Line timing, offsets, duplicate cues, metadata, blanks and enhanced LRC are handled without storing the text',()=>{
 const rows=parseLRC('\uFEFF[ar:PrivateArtist]\r\n[offset:+250]\n[00:05.25][00:02.25]we love the moon\n'+
  '[00:04.250] <00:04.26>dreams\n[0:06:25]light\n[00:06.250]unknown private\n[00:07.25]\n[00:08.25]stars\n[00:00.05]now',8);
 assert.deepEqual(rows.map(c=>[c.at,c.word]),[[2,'LOVE'],[4,'DREAMS'],[5,'LOVE'],[6,null],[7,null]]);
 assert.equal(rows[0].group,rows[2].group);
 assert.equal(rows[2].repeat,2);
 assert.ok(rows.at(-1).empty);
 assert.doesNotMatch(JSON.stringify(rows),/private|we love the moon|unknown/i);
 assert.equal(parseLRC('[offset:-100]\n[00:00.1]stars',1)[0].at,.2);
 for(const x of [undefined,'plain tags','[20:60.00]Hi','[00:01]moon\n'.repeat(8200),'a'.repeat(524289)])
  assert.deepEqual(parseLRC(x,30),[]);
});

const demo={seed:5,screens:{chapters:[{at:0}]},finale:{start:29}};
test('The stage discards the previous word on the exact boundary and never fills in a rejected line',()=>{
 const rows=parseLRC('[00:02]We dance\n[00:04]Unknown light\n[00:06]We dance\n[00:08]Stars\n[00:10]',30);
 const blocks=hookScore(rows,demo,30);
 assert.equal(blocks.length,1);
 assert.deepEqual(blocks[0].lines.map(c=>c.word),['DANCE',null,null,'STARS']);
 assert.deepEqual(blocks,hookScore(rows,demo,30));
 assert.equal(hookAt(blocks,1.99),null);
 assert.equal(hookAt(blocks,3.99).type.cue.word,'DANCE');
 assert.equal(hookAt(blocks,4).type,null);
 assert.equal(hookAt(blocks,6.5).type,null);
 assert.equal(hookAt(blocks,8.5,true).type.calm,true);
 assert.equal(hookAt(blocks,10),null);
 blocks[0].lines[0].parts=['UNREVIEWED'];
 assert.equal(hookAt(blocks,2.5).type,null);
 assert.equal(hookAt(blocks,2.5).word,null);
 assert.deepEqual(hookScore([],demo,30),[]);
 assert.deepEqual(hookScore(rows,{...demo,crowd:{at:1,length:10}},30),[]);
 assert.deepEqual(hookScore(rows,{...demo,finale:{start:3}},30),[]);
});

test('A filtered line replaces Signal lettering in both motion modes and disabling the accents restores the previous score',()=>{
 const show=arrange(neuro),start=show.screens.typography.cues[2].at+.15;
 const rows=[{at:start,word:'MOON',repeat:1},{at:start+2,word:'UNREVIEWED',repeat:1}];
 // Make room for the synthetic passage independent of the fixture duration.
 const plan=hookScore(rows,{...demo,finale:show.finale},neuro.duration);
 assert.ok(plan.length);
 const t=start+2.3;
 for(const calm of [false,true]){
  const before=sample(neuro,show,t,calm).screen;
  assert.ok(before.type);
  const filtered=sample(neuro,{...show,hooks:plan},t,calm).screen;
  assert.equal(filtered.type,null);
  assert.equal(filtered.echo,0);
  assert.ok([9,10,11].includes(filtered.id));
  assert.equal(sample(neuro,{...show,hooks:plan},start+.2,calm).screen.type.cue.word,'MOON');
  assert.deepEqual(sample(neuro,{...show,hooks:[]},t,calm).screen,before);
 }
});

// Small in-memory ZIP fixture. No third-party recordings or lyrics.
function zip(items){
 const bodies=[],entries=[];
 let pos=0;
 for(const [name,content] of items){
  const data=Buffer.from(content),file=Buffer.from(name),packed=deflateRawSync(data);
  const h=Buffer.alloc(30),d=Buffer.alloc(46);
  h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);
  h.writeUInt32LE(crc32(data),14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(data.length,22);
  h.writeUInt16LE(file.length,26);
  d.writeUInt32LE(0x02014b50);h.copy(d,6,4,30);d.writeUInt32LE(pos,42);
  entries.push(d,file);bodies.push(h,file,packed);
  pos+=h.length+file.length+packed.length;
 }
 const directory=Buffer.concat(entries),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(items.length,8);end.writeUInt16LE(items.length,10);
 end.writeUInt32LE(directory.length,12);end.writeUInt32LE(pos,16);
 return Buffer.concat([...bodies,directory,end]);
}

test('Local album pairs by number and title, reads nested LRC.zip.txt and ignores bonus video',async()=>{
 const lyrics=zip([['01 Light.lrc','[00:02.5]Light'],['02 Moon.lrc','[00:05]Moon']]);
 const binary=zip([['band - 02 Moon (Live).mp3','B'],['folder/01 Light.m4a','A'],
  ['bonus.mp4','video'],['__MACOSX/01 Moon.mp3','junk'],['LRC.zip.txt',lyrics]]);
 const album=await localEntries([new File([binary],'demo.zip')]);
 assert.deepEqual(album.map(e=>[e.number,e.synced]),[['01',true],['02',true]]);
 assert.equal((await album[0].audio()).type,'audio/mp4');
 assert.equal(await (await album[1].audio()).text(),'B');
 assert.equal(await album[1].text(),'[00:05]Moon');
});

test('Mismatched or ambiguous files and damaged optional lyrics keep playback audio-only',async()=>{
 const song=new File(['signal'],'01 Night.wav',{type:'audio/wav'});
 const lrc=new File(['[00:00]stars'],'night.LRC');
 const [pair]=await localEntries([song,lrc]);
 assert.equal(await pair.text(),'[00:00]stars');
 assert.equal(await pair.audio(),song);
 for(const files of [[song],[song,lrc,lrc],[song,new File(['abc'],'02 night.lrc')],
    [song,new File(['data'],'other.lrc')],[new File([zip([['Night.wav','A'],['lyrics.zip.txt','broken']])],'demo.zip')]]){
  const [entry]=await localEntries(files);
  assert.equal(entry.synced,false);
  assert.equal(await entry.text(),'');
 }
 await assert.rejects(localEntries([new File(['broken'],'broken.zip')]));
 const bad=zip([['Moon.mp3','data']]);bad[bad.indexOf(Buffer.from('PK\x01\x02'))+16]^=1;
 const [entry]=await localEntries([new File([bad],'broken.zip')]);
 await assert.rejects(entry.audio());
});
