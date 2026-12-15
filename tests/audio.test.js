import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transport,embeddedTrack} from '../web/audio.js';
import tracks from '../assets/tracks.json' with {type:'json'};

test('The standalone player gives native media the complete stereo playback files',async()=>{
 const html=readFileSync('dist/index.html','utf8');
 assert.match(html,/<audio id="music"/);
 for(const track of tracks){
  const bytes=readFileSync('assets/'+track.audio),encoded=bytes.toString('base64');
  assert.ok(html.includes(encoded));
  const file=embeddedTrack(encoded);
  assert.equal(file.type,'audio/mp4');
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),bytes);
 }
});

function fixture(){
 const media=new EventTarget(),events=[],errors=[];
 const fire=event=>media.dispatchEvent(new Event(event));
 Object.assign(media,{paused:true,readyState:0,currentTime:0,duration:40,
  load(){this.readyState=0;this.currentTime=0},
  pause(){this.paused=true;fire('pause')},
  async play(){this.paused=false;fire('playing')}
 });
 const player=transport(media,active=>events.push(active),err=>errors.push(err));
 player.attach(new Blob(['fixture']),40);
 return {media,player,events,errors,fire};
}
test('Preload seeks, play, pause and track swaps follow the native media clock',async()=>{
 const {player,media,events,fire}=fixture();
 player.seek(12.92);
 assert.equal(player.now(),12.92);
 media.readyState=1;fire('loadedmetadata');
 assert.equal(media.currentTime,12.92);
 await player.play();
 assert.equal(events.at(-1),true);
 media.currentTime=17.6;
 assert.equal(player.now(),17.6);
 player.pause();assert.equal(events.at(-1),false);
 media.ended=true;fire('ended');assert.equal(player.now(),40);
 await player.play();assert.equal(media.currentTime,0);
 player.attach(new Blob(['second']),35);
 assert.equal(player.now(),0);
});
test('Mute, unmute and zero volume preserve the last audible level',()=>{
 const {player,media}=fixture();
 player.volume(.63);player.toggleMute();
 assert.equal(media.muted,true);
 player.toggleMute();assert.equal(media.volume,.63);assert.equal(media.muted,false);
 player.volume(0);player.toggleMute();
 assert.equal(media.volume,.63);assert.equal(media.muted,false);
});
test('Playback denied by the browser leaves the show paused with a retry message',async()=>{
 const {player,media,errors,events}=fixture();
 media.play=async()=>{throw new DOMException('Blocked','NotAllowedError')};
 await player.play();
 assert.equal(events.at(-1),false);
 assert.match(errors[0],/Press Play/);
});
