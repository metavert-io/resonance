import {stageGesture} from './stage-gesture.js';
import {createDevice} from './device.js';
import {localEntries} from './album.js';
import {embeddedLyrics} from './lyrics.js';
import {cleanTitle,parseLRC,hookScore,phraseScore,stageText,tagRows} from '../plugins/festival/hooks.js';
import {typeSession} from '../plugins/festival/typography.js';
import {transport,embeddedTrack} from './audio.js';
import {mono48} from '../plugins/festival/resample.js';
import {recordingId,arrangementSeed} from '../plugins/festival/music.js';
import {concert,views} from './concert.js';
import {arrange,sample} from '../plugins/festival/director.js';

import icons from '../assets/icons.json';
const $=id=>document.getElementById(id),icon=id=>'<svg aria-hidden="true" viewBox="0 0 256 256">'+icons[id]+'</svg>';
const param=new URLSearchParams(location.search);
const sequence=typeSession();
const tracks=TRACKS;
const initialShows=new Map();
function firstShow(track){
 if(!initialShows.has(track))initialShows.set(track,arrange(track.map));
 return initialShows.get(track);
}
let suspended=false;
let selected=tracks.find(t=>t.id===param.get('track'))||tracks[0];
let deck,song=selected.map,show=firstShow(selected),title=selected.title;
let highlights=[],visuals=[],album=[],localTrack=null,rows=[];
let orbitUntil=null,gesture;
let view=0,edition=0,poster=true,playing=false,dirty=true,busy=false;
let idleTimer,messageTimer,lastUI=0,lastFrame=0,dt=0,counter=0,ratio=1,settings=false;
const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const error=e=>{console.error(e);$('busy').hidden=false;$('busy').textContent=String(e?.message||e).slice(0,500)};
window.addEventListener('error',e=>error(e.error||e.message));window.addEventListener('unhandledrejection',e=>error(e.reason));
function tell(m,duration=2300){$('toast').textContent=m;$('toast').hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('toast').hidden=true,duration)}
function wake(){
 document.body.classList.remove('idle');clearTimeout(idleTimer);
 if(playing&&!settings&&$('cameras').hidden&&$('library').hidden)idleTimer=setTimeout(()=>{document.body.classList.add('idle')},2800);
}
const music=$('music');
const mobile=typeof RESONANCE_IOS!=='undefined'&&RESONANCE_IOS;
const device=mobile?createDevice(playState):null;
function playState(active){
 playing=active;
 if(active)poster=false;
 controls();
 device?.post('awake',{on:active});
}
const output=transport(music,active=>{if(!device?.current)playState(active)},tell);
const now=()=>device?.current?device.now():output.now();
function leaveMusic(){
 if(!device?.current)return;
 device.release();playing=false;
 document.body.classList.remove('native-music');
}
function pauseAudio(){
 if(device?.current)device.post('pause');else output.pause();
}
function setupPhone(){
 $('stageHelp').onclick=()=>{menu(false);device.post('help')};
 $('rotateStage').onclick=()=>{
  menu(false);device.post('rotate',{portrait:innerWidth>innerHeight});
 };
 window.resonanceRotationDenied=()=>tell('Rotation unavailable in this window');

 $('deviceMusic').onclick=()=>{if(!busy){library(false);menu(false);cameras(false);device.post('library')}};
 function step(by){
  if(busy)return;
  if(device.current){device.post('skip',{by});return}
  if(localTrack&&album.includes(localTrack)){
   playEntry(album[(album.indexOf(localTrack)+by+album.length)%album.length]);
  }else choose(tracks[(tracks.indexOf(selected)+by+tracks.length)%tracks.length]);
 }
 $('prevSong').onclick=()=>step(-1);$('nextSong').onclick=()=>step(1);
 music.addEventListener('ended',()=>{
  if(busy||device.current||music.loop)return;
  const i=album.indexOf(localTrack);
  if(i>=0&&i+1<album.length)playEntry(album[i+1]);
 });
 window.resonanceResume=()=>{suspended=false};
 window.resonanceSuspend=()=>{suspended=true;pauseAudio();device.post('awake',{on:false})};
 const ui={
  refresh,analyze:mono=>analyze(mono,true),
  loading(){
   output.pause();device.post('awake',{on:false});playing=false;busy=true;library(false);menu(false);cameras(false);
   document.body.classList.add('native-music');
   $('busy').textContent='Preparing the next stage…';$('busy').hidden=false;
  },
  ready(item,map,lyrics){
   resetCamera();selected=null;localTrack=null;song=map;
   title=cleanTitle(item.title,String(item.index+1).padStart(2,'0'));
   rows=tagRows(lyrics,map);poster=true;playing=false;
   busy=false;$('busy').hidden=true;
   newShow(0,false);controls();
   if(map.ambient){
    if(!item.warned&&map.guidance)tell('Ambient · No beat sync. '+map.guidance,7000);
    else tell('Ambient · '+map.reason+' · No beat sync');
   }
  },
  fail(text){
   busy=false;$('busy').hidden=true;document.body.classList.remove('native-music');
   setTrack(tracks[0]);tell(text);
  }
 };
 window.resonanceEvent=event=>device.receive(event,ui);
 $('file').removeAttribute('accept');
 $('loop').addEventListener('change',()=>device.post('repeat',{on:$('loop').checked}));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)device.post('awake',{on:playing})});
}
function syncVolume(){
 const v=music.muted?0:music.volume;
 $('vol').value=String(v);
 $('mute').innerHTML=icon(v?'SpeakerHigh':'SpeakerSlash');$('mute').ariaLabel=v?'Mute':'Unmute';
}
function builtIn(track){return embeddedTrack(AUDIO[tracks.indexOf(track)])}
function setTrack(track,file=builtIn(track),entry=null,lines=[]){
 leaveMusic();if(mobile)resetCamera();output.attach(file,track.map.duration);
 rows=lines;localTrack=entry;selected=entry?null:track;song=track.map;title=track.title;poster=true;playing=false;
 newShow(0,false);controls();
}
function choose(track){
 if(busy)return;
 library(false);menu(false);
 if(selected===track)return;
 const active=playing;
 setTrack(track);
 if(active)output.play();
}
function library(open){
 $('library').hidden=!open;$('tracks').setAttribute('aria-expanded',String(open));
 if(open){
  menu(false);cameras(false);
  $('trackHeading').textContent=album.length?(mobile?'Files queue':'Local album'):'Built-in tracks';
  const options=album.map(entry=>{
   const option=document.createElement('button');
   option.innerHTML='<span><strong></strong><small></small></span><time></time>'+icon('Check');
   option.querySelector('strong').textContent=entry.label;
   option.querySelector('small').textContent=entry.synced?'LOCAL  ·  FILTERED LRC':'LOCAL  ·  AUDIO';
   option.setAttribute('aria-current',String(entry===localTrack));
   option.onclick=()=>{if(entry===localTrack)library(false);else playEntry(entry)};
   return option;
  });
  if(options.length){
   const heading=document.createElement('h3');
   heading.textContent='BUILT-IN TRACKS';options.push(heading);
  }
  $('trackList').replaceChildren(...options,...tracks.map(track=>{
   const option=document.createElement('button');
   option.innerHTML='<span><strong></strong><small></small></span><time></time>'+icon('Check');
   option.querySelector('strong').textContent=track.title;
   option.querySelector('small').textContent=firstShow(track).name+'  ·  '+track.map.bpm+' BPM';
   option.querySelector('time').textContent=time(track.map.duration);
   option.setAttribute('aria-current',String(selected===track));
   option.onclick=()=>choose(track);
   return option;
  }));
 }
 wake();
}
// Explicit requests must repaint even when the browser throttles animation
// frames and timers behind another window.
function refresh(){
 dirty=true;
 const ms=performance.now();
 if(lastFrame&&(!playing||ms-lastFrame>85))draw(ms);
}
function controls(){
 $('play').innerHTML=icon(playing?'Pause':'Play');$('play').ariaLabel=playing?'Pause':'Play';wake();refresh();
}
function toggle(){
 if(busy)return;
 if(device?.current){device.post(playing?'pause':'play');return}
 if(music.paused)output.play();else output.pause();
}
function seek(t){
 if(orbitUntil!==null)resetCamera();
 poster=false;if(device?.current)device.seek(t);else output.seek(t);refresh();
}
function analyze(buffer,downsampled=false){
 return new Promise((resolve,reject)=>{
  const samples=downsampled?buffer:mono48(buffer);
  const workerURL=URL.createObjectURL(new Blob([WORKER],{type:'text/javascript'}));
  const worker=new Worker(workerURL);
  const done=()=>{worker.terminate();URL.revokeObjectURL(workerURL)};
  worker.onmessage=e=>{done();e.data.error?reject(Error(e.data.error)):resolve(e.data)};
  worker.onerror=e=>{e.preventDefault();done();reject(Error('Audio analysis failed'))};
  worker.postMessage(downsampled?{mono12:samples}:samples,[samples.buffer]);
 });
}
async function load(list){
 if(busy||!list?.length)return;
 // Copy the FileList before resetting the chooser or leaving a drop event.
 const files=Array.from(list);$('file').value='';
 busy=true;
 let entries;
 try{
  entries=await localEntries(files,mobile);
  for(const entry of entries)entry.label=cleanTitle(entry.title,entry.number||String(entry.index).padStart(2,'0'));
 }catch{
  tell(mobile?'Select audio, an album ZIP, or one M3U with its audio files.':'Choose audio with an optional LRC, or an album ZIP.');
  return;
 }finally{busy=false}
 if(entries.length>1){
  album=entries;
  pauseAudio();library(true);return;
 }
 await playEntry(entries[0]);
}
async function playEntry(entry){
 if(busy)return;
 const wasPlaying=playing;
 pauseAudio();busy=true;library(false);menu(false);cameras(false);
 $('busy').textContent='Listening for changes…';$('busy').hidden=false;
 try{
  const file=await entry.audio(),raw=await file.arrayBuffer(),id=recordingId(new Uint8Array(raw));
  const match=tracks.find(track=>track.map.seed===id);
  // decodeAudioData may transfer its buffer. Read the tag first.
  const lyrics=entry.synced?await entry.text().catch(()=>''):embeddedLyrics(raw);
  let map=match?.map;
  if(!map){
   const seed=arrangementSeed(new Uint8Array(raw));
   const decoder=new OfflineAudioContext(2,1,48000);
   map=await analyze(await decoder.decodeAudioData(raw));map.seed=seed;
  }
  const lines=entry.synced?parseLRC(lyrics,map.duration):tagRows(lyrics,map);
  if(match&&!lines.length&&!album.includes(entry))setTrack(match);
  else setTrack({map,title:entry.label},file,entry,lines);
  if(!suspended)await output.play();
  if((entry.synced||lyrics)&&playing)tell(show.hooks.length?
   (lines[0]?.untimed?'Lyrics on the beat · No line timings':'Timed lyrics · Filtered'):
   'Playing without lyric accents');
 }catch{tell('Could not read that track. Try MP3, WAV or AAC.');if(wasPlaying&&!suspended){if(device?.current)device.post('play');else await output.play()}}
 finally{busy=false;$('busy').hidden=true}
}
function lyricSettings(){
 const mode=$('lyricMode').value;
 const phrases=phraseScore(rows,show,song.duration);
 const accents=hookScore(rows,show,song.duration);
 $('hookLabel').hidden=!phrases.length&&!accents.length;
 $('lyricInfo').hidden=$('hookLabel').hidden;
 $('lyricInfo').textContent=rows[0]?.untimed?'Embedded lyrics have no timestamps. Words follow beats and may differ from the vocal.':
  'Timed lines guide the display. Long lines may appear in two parts.';
 const hooks=mode==='off'?[]:mode==='accents'?accents:phrases;
 $('lyricMode').querySelector('[value=accents]').disabled=!accents.length;
 show={...show,hooks};
 $('hook').hidden=!show.hooks.length;
 refresh();
}
function nextHook(){
 if(!show.hooks.length||busy)return;
 const cue=show.hooks.find(c=>c.at>now()+1.05)||show.hooks[0];
 seek(Math.max(0,cue.at-1));menu(false);wake();
}
function newShow(n,notify=true){
 edition=n;show=sequence(song,selected&&n===0?firstShow(selected):arrange(song,n));
 lyricSettings();
 highlights=show.lighting.filter(c=>c.dark||c.shift||c.effect);
 if(!highlights.length)highlights=show.lighting;
 visuals=show.screens.chapters.slice(1);
 const reprise=show.screens.reprise;
 if(reprise)visuals.push({at:reprise.source,name:'Theme'},reprise);
 if(show.crowd)visuals.push(show.crowd);
 visuals.sort((a,b)=>a.at-b.at);
 $('visual').hidden=!visuals.length;
 $('highlight').hidden=!highlights.length;
 const item=device?.current;
 $('source').textContent=item?(song.ambient?'AMBIENT':'MUSIC')+' · '+(item.index+1)+'/'+item.count:selected?'BUILT-IN TRACK':'LOCAL TRACK';
 $('audioInfo').hidden=!mobile;
 // Drop notices for the previous song on immediate skips.
 clearTimeout(messageTimer);$('toast').hidden=true;
 const help=song.guidance||'For music sync, open an unprotected copy in Files.';
 $('audioInfo').textContent=song.ambient?'Ambient · '+song.reason+'. The stage follows time only. '+help:
  'Audio sync · The lights and cameras follow this recording.';
 $('meters').hidden=!!song.ambient;
 $('title').textContent=title;$('title').title=title;
 $('edition').textContent=show.name.toUpperCase()+' / '+String(n+1).padStart(2,'0');
 $('seek').max=song.duration;$('length').textContent=time(song.duration);
 if(notify)tell(show.name+'  ·  '+sample(song,show,now()).screen.name);
 refresh();
}
function nextHighlight(list=highlights){
 if(busy||!list.length)return;
 const available=$('calm').checked?list.filter(c=>c!==show.crowd):list;
 if(!available.length){tell('No screen changes in this arrangement');return}
 const t=now(),c=available.find(v=>v.at>t+3.05)||available[0];
 seek(Math.max(0,c.at-3));
 menu(false);wake();
}
function drawWave(t){
 const canvas=$('wave'),g=canvas.getContext('2d');
 const W=canvas.width,H=canvas.height,played=t/song.duration*W;
 if(song.ambient){
  // There is no measured amplitude. Show progress and the actual reason.
  g.clearRect(0,0,W,H);
  g.fillStyle='#ffffff55';g.fillRect(0,H*.76,W,4);
  g.fillStyle='#daff62';g.fillRect(0,H*.76,played,4);
  g.beginPath();g.arc(played,H*.76,6,0,2*Math.PI);g.fill();
  g.font='500 '+Math.min(24,H*.4)+'px -apple-system, sans-serif';
  g.fillStyle='#fafbfa';g.textAlign='center';g.fillText(song.reason+' · No beat sync',W/2,H*.54,W-4);
  return;
 }
 g.clearRect(0,0,W,H);const density=Math.ceil(W/7);
 for(let k=0;k<density;k++){
  const left=k/density*W,start=Math.floor(k/density*1200),stop=Math.ceil((k+1)/density*1200);
  const val=Math.max(...song.wave.slice(start,stop));
  const h=Math.max(3,H*(.05+.88*val/255));
  g.fillStyle=left<played?'#daff62':'rgba(226,230,248,.6)';
  g.fillRect(left,(H-h)*.5,3.6,h);
 }
 g.fillStyle='#daff62';g.fillRect(played,0,3,H);
}
function hud(f,t){
 $('elapsed').textContent=time(t);$('seek').value=String(t);$('seek').setAttribute('aria-valuetext',time(t));drawWave(t);
 if(!$('monitor').hidden){
  const cue=f.lights.visibility<.1?'Blackout':f.lights.move||'';
  const next=show.lighting.find(c=>c.at>t);
  const word=f.screen.type?.cue;
  const effect=f.finish<1?show.finale.mode:f.screen.theme?(f.screen.theme.repeat?'Theme return':'Theme'):f.celebration?.name||(f.age>=0?f.reveal?.effect:f.build>0?'Building':'');
  $('readout').innerText=[views[view]+'  ·  '+(f.shot||$('stage').dataset.shot),show.name+'  ·  '+(song.ambient?'Ambient':song.confidence>.21?song.bpm+' BPM':'Free pulse'),'Scene '+(f.sec+1)+' / '+show.sections.length+'  ·  '+f.screen.name+(stageText(word)?' · '+word.word:''),song.ambient?'Clock only · No beat sync':[cue,effect||word?.style].filter(Boolean).join(' · ')||'Following rhythm',next?'Next  '+next.move+'  '+next.at.toFixed(2)+'s':'Final passage',(playing&&dt?Math.round(1000/dt)+' fps  ·  ':'')+$('stage').width+' px'].join('\n');
  if(!song.ambient)$('meters').innerHTML=['Bass','Mid','Air','Onsets'].map((name,i)=>'<div style="--power:'+Math.round(100*[f.bass,f.mid,f.air,f.tick][i])+'%">'+name+'</div>').join('');
 }
}
function phoneScale(){
 return Math.min(1.8,devicePixelRatio,1440/Math.max(innerWidth,innerHeight),Math.sqrt(1280000/(innerWidth*innerHeight)));
}
function resize(){
 if(mobile){
  ratio=Math.min(ratio,phoneScale());
  $('rotateStage').querySelector('span').textContent=innerWidth>innerHeight?'Switch to portrait':'Switch to landscape';
 }
 deck.resize(innerWidth,innerHeight,ratio);
 const w=$('wave');w.width=w.clientWidth*2;w.height=w.clientHeight*2;dirty=true;
}
function draw(ms){
 if(!dirty&&!playing)return;
 const t=now();
 if(orbitUntil!==null&&t>=orbitUntil)resetCamera();
 const f=deck.frame(song,show,t,view,$('calm').checked,poster);
 if($('stage').dataset.shot!==f.shot)$('stage').dataset.shot=f.shot;
 if(playing&&lastFrame&&ms-lastFrame<250){
  dt=dt?dt*.94+.06*(ms-lastFrame):ms-lastFrame;
  if(++counter>110){
   const cap=mobile?phoneScale():Math.min(devicePixelRatio,2020/innerWidth);
   if(dt>34&&ratio>.70){ratio=Math.max(.68,ratio*.79);resize()}
   else if(dt<19&&ratio<cap*.9){ratio=Math.min(cap,ratio*1.08);resize()}
   counter=0;
  }
 }
 lastFrame=ms;
 if(dirty||ms-lastUI>60){hud(f,t);lastUI=ms}
 dirty=false;
}
function menu(b){
 settings=b;$('menu').hidden=!b;$('settings').setAttribute('aria-expanded',String(b));wake();
}
function cameras(b){
 $('cameras').hidden=!b;$('view').setAttribute('aria-expanded',String(b));wake();
 if(b)$('cameras').innerHTML=views.map((name,i)=>'<button data-view="'+i+'" class="'+(i===view?'selected':'')+'">'+name+(i===view?icon('Check'):'')+'</button>').join('');
}
function setCamera(i){
 view=i;orbitUntil=null;
 $('viewName').textContent=views[i];
 $('view').ariaLabel='Camera · '+views[i];
 $('resumeDirector').hidden=!i;
}
function resetCamera(){gesture?.clear();setCamera(0)}
function changeView(i){
 gesture?.clear();setCamera(i);cameras(false);poster=false;refresh();
}
function tick(ms){draw(ms);requestAnimationFrame(tick)}
function setup(){
 if(mobile)setupPhone();
 // Some browsers suspend animation frames when another window covers the
 // player. Keep the transport and paused, explicitly requested frames current.
 setInterval(()=>{
  const ms=performance.now();
  if(ms-lastFrame>240){
   if(dirty||!document.hidden)draw(ms);
   else if(playing)hud(sample(song,show,now(),$('calm').checked),now());
  }
 },250);
 $('calm').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
 $('lyricMode').onchange=lyricSettings;$('hook').onclick=nextHook;
 $('file').onchange=e=>load(e.target.files);$('load').onclick=()=>$('file').click();
 $('play').onclick=toggle;$('seek').oninput=e=>seek(+e.target.value);
 $('remix').onclick=()=>newShow(edition+1);
 $('settings').onclick=()=>menu(!settings);$('close').onclick=()=>menu(false);
 $('stats').onchange=e=>{$('monitor').hidden=!e.target.checked;refresh()};
 $('calm').onchange=refresh;
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 $('resumeDirector').onclick=()=>changeView(0);
 $('view').onclick=()=>cameras($('cameras').hidden);
 $('cameras').onclick=e=>{const b=e.target.closest('button');if(b)changeView(+b.dataset.view)};
 $('highlight').onclick=()=>nextHighlight();
 $('visual').onclick=()=>nextHighlight(visuals);
 $('reset').onclick=()=>{newShow(0);menu(false)};
 $('tracks').onclick=()=>library($('library').hidden);
 $('closeTracks').onclick=()=>library(false);
 music.addEventListener('volumechange',syncVolume);
 output.volume(+$('vol').defaultValue);syncVolume();
 // Browser history can restore a range control from the previous song.
 // Reflect the live element, including a user mute on a cached page.
 window.addEventListener('pageshow',()=>setTimeout(()=>{syncVolume();refresh()},0));
 $('vol').oninput=e=>{output.volume(+e.target.value);syncVolume()};
 $('mute').onclick=()=>{output.toggleMute();syncVolume()};
 $('loop').onchange=e=>music.loop=e.target.checked;
 music.loop=$('loop').checked;
 music.addEventListener('timeupdate',()=>{
  if(!busy&&playing&&performance.now()-lastFrame>250)draw(performance.now());
 });
 $('full').onclick=async()=>{try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
 }catch{tell('Fullscreen is unavailable in this browser.')}};
 document.onfullscreenchange=()=>{$('full').innerHTML=icon(document.fullscreenElement?'ArrowsIn':'ArrowsOut')};
 document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#tracks,#library'))library(false);
  if(!e.target.closest('#settings,#menu'))menu(false);
  if(!e.target.closest('#view,#cameras'))cameras(false);
  wake();
 });
 window.addEventListener('pointermove',wake);window.addEventListener('keydown',e=>{
  wake();if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Escape'){menu(false);cameras(false);library(false);return}
  if(e.target.matches('select'))return;
  if(e.code==='KeyT'&&device?.current){if(!busy)device.post('skip',{by:1});return}
  if(e.code==='KeyT'){
   if(localTrack&&album.includes(localTrack))playEntry(album[(album.indexOf(localTrack)+1)%album.length]);
   else choose(tracks[(tracks.indexOf(selected)+1)%tracks.length]);
  }
  if(e.code==='KeyL')nextHook();
  if(e.target.matches('input[type=checkbox]')||e.target.matches('input')&&e.code!=='Space')return;
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(now()+(e.code==='ArrowRight'?5:-5))}
  if(e.code==='KeyF')$('full').click();if(e.code==='KeyM')$('mute').click();
  if(e.code==='KeyC')changeView((view+1)%views.length);
  if(e.code==='KeyN')nextHighlight();
  if(e.code==='KeyV')nextHighlight(visuals);
  if(e.code==='KeyR')newShow(edition+1);
 });
 const stage=$('stage');
 gesture=stageGesture((dx,dy,touch)=>{
  // Touch exploration from Director is temporary. Choosing Orbit from
  // the menu is an explicit request to stay there until Resume Director.
  if(view!==6){
   const borrow=view===0&&(mobile||touch);
   setCamera(6);poster=false;cameras(false);
   if(borrow)orbitUntil=Infinity;
  }else if(orbitUntil!==null)orbitUntil=Infinity;
  deck.orbit.yaw=Math.max(-1.32,Math.min(1.32,deck.orbit.yaw-dx*.004));
  deck.orbit.pitch=Math.max(-.08,Math.min(1.1,deck.orbit.pitch+dy*.004));
  dirty=true;
 },()=>{
  if(orbitUntil===null)return;
  const t=now(),next=show.cuts.find(c=>c.t>=t+1.5);
  orbitUntil=Math.min(t+6,next?.t??Infinity);
 });
 stage.onpointerdown=gesture.down;stage.onpointermove=gesture.move;
 stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=gesture.end;
 stage.onwheel=e=>{
  if(mobile&&view!==6)return;
  if(view!==6)changeView(6);
  deck.orbit.radius=Math.max(19,Math.min(114,deck.orbit.radius+e.deltaY*.052));dirty=true;
 };
 window.ondragover=e=>{e.preventDefault();$('drop').hidden=false};
 window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
 window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;load(e.dataTransfer.files)};
 window.addEventListener('resize',resize);
}
try{
 deck=concert($('stage'));
 deck.renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error(gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))};
 setup();output.attach(builtIn(selected),song.duration);newShow(Math.max(0,parseInt(param.get('show'))||0),false);
 ratio=mobile?phoneScale():Math.min(devicePixelRatio,1.65,2048/innerWidth);resize();
 if(param.has('at'))seek(+param.get('at')||0);
 if(param.has('view'))changeView(Math.max(0,Math.min(6,+param.get('view')||0)));
 tick(performance.now());$('busy').hidden=true;
}catch(e){error(e)}
