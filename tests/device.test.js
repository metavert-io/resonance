import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ambientMap,createDevice,decodeMix,deviceClock} from '../web/device.js';
import {localEntries} from '../web/album.js';
import {orderPlaylist} from '../web/playlist.js';
import {arrange,sample} from '../plugins/festival/director.js';

test('M3U8 respects repeats, local paths and URL-escaped names, skipping ambiguous and remote entries',()=>{
 const items=['a song.m4a','repeat.mp3','z.wav','repeat.mp3'].map(filename=>({filename}));
 const queue=orderPlaylist('\ufeff#EXTM3U\r\n#EXTINF:150,A\r\nfile:///Music/a%20song.m4a\r\nC:\\Music\\Z.WAV\nhttps://host/z.wav\nrepeat.mp3\na song.m4a\nmissing.mp3',items);
 assert.deepEqual(queue.map(e=>[e.index,e.filename]),[[1,'a song.m4a'],[2,'z.wav'],[3,'a song.m4a']]);
 assert.throws(()=>orderPlaylist('https://host/z.wav\nrepeat.mp3',items));
});
test('Apple audio MIME on playlist and lyric files never adds them to the queue',async()=>{
 const list=new File(['second.m4a\nFirst.mp3\nsecond.m4a'],'My Set.m3u',{type:'audio/x-mpegurl'});
 const audio=[new File(['1'],'First.mp3'),new File(['2'],'second.m4a'),new File(['words'],'second.lrc',{type:'audio/x-lrc'})];
 const items=await localEntries([list,...audio],true);
 assert.deepEqual(items.map(x=>x.title),['second','First','second']);
 assert.equal(await items[0].text(),'words');
 assert.equal(await (await items[1].audio()).text(),'1');
 assert.equal((await localEntries([list,...audio])).length,2);
 await assert.rejects(localEntries([list],true));
 await assert.rejects(localEntries([list,list,...audio],true));
});
test('Music clock freezes during a stall or pause and clamps at the end',()=>{
 let ms=0;
 const c=deviceClock(()=>ms);
 c.set(9,true); ms=135;assert.equal(c.now(10),9.135);
 ms=1600;assert.equal(c.now(10),9.42);
 c.set(5,false);ms+=700;assert.equal(c.now(10),5);
 c.set(9.9,true);ms+=300;assert.equal(c.now(10),10);
});
test('Little endian mono data decodes across native chunks',()=>{
 const mix=decodeMix([Uint8Array.of(0,128,0,192),Uint8Array.of(0,0,0,64,255,127)]);
 assert.deepEqual([...mix],[-1,-.5,0,.5,32767/32768]);
 assert.throws(()=>decodeMix([]));assert.throws(()=>decodeMix([Uint8Array.of(0)]));
});
test('Ambient playback uses a seeded, seekable show without measured events',()=>{
 const m=ambientMap(190,13),show=arrange(m);
 assert.equal(m.ambient,true);assert.equal(m.confidence,0);assert.equal(m.events.length,0);
 assert.deepEqual(m,ambientMap(190,13));assert.notEqual(m.seed,ambientMap(190,14).seed);
 for(const time of [0,35,189.9])assert.ok(Number.isFinite(sample(m,show,time).bass));
 for(const duration of [Infinity,NaN,0,-2,10801])assert.throws(()=>ambientMap(duration,3));
});
function stage(t){
 const messages=[],playing=[],ready=[],failed=[];
 const prior=globalThis.window;
 globalThis.window={webkit:{messageHandlers:{resonance:{postMessage:e=>messages.push(e)}}}};
 t.after(()=>{if(prior===undefined)delete globalThis.window;else globalThis.window=prior});
 const device=createDevice(on=>playing.push(on));
 const ui={loading(){},refresh(){},ready:(...args)=>ready.push(args),fail:msg=>failed.push(msg),
  analyze:async mono=>({duration:20,mono:[...mono]})};
 const receive=(type,id,data={})=>device.receive({type,id,...data},ui);
 const start=id=>receive('loading',id,{duration:20,seed:'1',index:0,count:2});
 const samples=id=>receive('samples',id,{data:Buffer.from([0,64,0,192]).toString('base64')});
 return {device,ui,messages,playing,ready,failed,receive,start,samples};
}
test('Native songs hand off only after analysis, ignore stale clocks and release playback',async t=>{
 const s=stage(t);
 s.device.post('library');assert.deepEqual(s.messages.pop(),{action:'library',id:0});
 await s.start(4);await s.samples(4);
 assert.equal(s.messages.length,0);
 await s.receive('ready',4,{mapped:true,lyrics:'local'});
 assert.deepEqual(s.ready[0][1].mono,[.5,-.5]);assert.equal(s.ready[0][2],'local');
 assert.deepEqual(s.messages.pop(),{action:'play',id:4});
 await s.receive('clock',3,{time:5,running:true});assert.equal(s.playing.length,0);
 await s.receive('clock',4,{time:5,running:true});
 s.device.seek(99);assert.equal(s.messages.pop().seconds,20);
 s.device.seek(-3);assert.equal(s.messages.pop().seconds,0);
 s.device.release();assert.deepEqual(s.playing,[true,false]);
 assert.equal(s.device.current,null);assert.deepEqual(s.messages.pop(),{action:'stop',id:4});
});
test('Interrupted analysis cannot start a replaced selection, and Music errors free the queue',async t=>{
 const s=stage(t);let finish;
 s.ui.analyze=()=>new Promise(resolve=>finish=resolve);
 await s.start(1);await s.samples(1);
 const analyzing=s.receive('ready',1,{mapped:true});
 await s.start(2);finish({duration:20});await analyzing;
 assert.equal(s.messages.length,0);
 await s.receive('ready',2,{mapped:false});
 assert.ok(s.ready[0][1].ambient);assert.equal(s.messages[0].id,2);
 await s.receive('error',2,{text:'Unavailable'});
 assert.deepEqual(s.failed,['Unavailable']);assert.equal(s.device.current,null);
});
test('Incomplete analysis gracefully switches to time-based lighting',async t=>{
 const s=stage(t);s.ui.analyze=async()=>({duration:3});
 await s.start(1);await s.samples(1);await s.receive('ready',1,{mapped:true});
 assert.equal(s.ready[0][1].ambient,true);
});
test('Public Xcode project leaves signing local and uses Release for Run and Archive',()=>{
 const settings=readFileSync('ios/Resonance.xcodeproj/project.pbxproj','utf8');
 assert.match(settings,/PRODUCT_BUNDLE_IDENTIFIER = org\.example\.resonance;/);
 assert.doesNotMatch(settings,/DEVELOPMENT_TEAM|DevelopmentTeam|PROVISIONING_PROFILE|CODE_SIGN_IDENTITY|ProvisioningStyle = Manual/);
 const scheme=readFileSync('ios/Resonance.xcodeproj/xcshareddata/xcschemes/Resonance.xcscheme','utf8');
 for(const action of ['LaunchAction','ArchiveAction'])assert.match(scheme,new RegExp('<'+action+'[^>]+buildConfiguration = "Release"'));
});

test('A song change resets playback and ignores reordered messages from earlier queue entries',async t=>{
 const s=stage(t);
 await s.start(1);await s.samples(1);await s.receive('ready',1,{mapped:true});
 await s.receive('clock',1,{time:19.8,running:true});
 await s.start(2);
 await s.receive('clock',2,{time:19.8,running:true});
 await s.start(1);
 await s.receive('clock',1,{time:20,running:true});
 assert.equal(s.device.current.id,2);
 assert.equal(s.device.now(),0);
 await s.samples(2);await s.receive('ready',2,{mapped:true});
 await s.receive('clock',1,{time:20,running:true});
 assert.equal(s.device.now(),0);
 await s.receive('clock',2,{time:.5,running:true});
 assert.ok(s.device.now()>=.5&&s.device.now()<.7);
 assert.deepEqual(s.playing,[true,false,true]);
});
test('Ambient fallback identifies why and never displays unsynchronized lyrics',async t=>{
 const s=stage(t);
 await s.start(1);await s.receive('ready',1,{mapped:false,reason:'Protected audio',lyrics:'test'});
 assert.equal(s.ready[0][1].reason,'Protected audio');
 assert.equal(s.ready[0][2],'');
 await s.start(2);await s.receive('ready',2,{mapped:true});
 assert.equal(s.ready[1][1].reason,'Audio analysis failed');
});
test('Native clock corrects for bounded message delivery time only during playback',()=>{
 const c=deviceClock(()=>0);
 c.set(1,true,65);assert.equal(c.now(3),1.065);
 c.set(1,false,80);assert.equal(c.now(3),1);
 c.set(1,true,10000);assert.equal(c.now(3),1.2);
});
test('Ambient pieces have varied framing within their first ten seconds',()=>{
 for(let seed=0;seed<20;seed++){
  const {cuts}=arrange(ambientMap(180,seed));
  assert.equal(cuts[0].mode,0);
  assert.ok(cuts.some(c=>c.t<10&&c.mode!==0));
  assert.ok(cuts.some(c=>c.mode===5));
  assert.equal(cuts.at(-1).end,180);
  for(const [i,c] of cuts.entries()){
   assert.ok(c.end>c.t);if(i)assert.equal(c.t,cuts[i-1].end);
  }
 }
});

test('Playlist guidance belongs to one unreadable song and never to a failed analysis',async t=>{
 const s=stage(t);
 const guidance='Download your purchased copy';
 await s.start(1);await s.receive('ready',1,{mapped:false,reason:'No readable download',guidance});
 assert.equal(s.ready[0][1].guidance,guidance);
 await s.start(2);await s.receive('ready',2,{mapped:true,guidance});
 assert.equal(s.ready[1][1].reason,'Audio analysis failed');
 assert.equal(s.ready[1][1].guidance,undefined);
 await s.start(3);await s.samples(3);await s.receive('ready',3,{mapped:true});
 assert.equal(s.ready[2][1].guidance,undefined);
});
