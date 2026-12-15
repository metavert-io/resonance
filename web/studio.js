import {contact,proofs,benchmark} from './proofs.js';
import {highlights,clipSeconds} from './reel.js';
import {concert} from './concert.js';
import {arrange} from '../plugins/festival/director.js';

const $=id=>document.getElementById(id),status=t=>$('status').innerText=t;
const canvas=$('film'),sheet=$('contact'),g=sheet.getContext('2d');
const config=new URLSearchParams(location.search);
const selected=TRACKS.find(t=>t.id===config.get('track'))||TRACKS[0],score=selected.map;
for(const t of TRACKS)$('track').add(new Option(t.title,t.id,false,t===selected));
$('track').onchange=()=>{location.search='?track='+$('track').value};
const prefix=selected===TRACKS[0]?'Resonance':'Resonance-'+selected.id;
const save=(blob,name)=>{
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
};
async function run(){
 const stage=concert(canvas);stage.resize(1280,720,1);
 stage.renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error(gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))};
 const shows=Array.from({length:8},(_,i)=>arrange(score,i));
 const cueSheet=config.has('cues'),screens=config.has('screens');
 if(config.has('proofs'))return proofs(stage,canvas,sheet,TRACKS,status,save);
 if(config.has('benchmark'))return benchmark(stage,score,shows[0],status);
 const count=contact(stage,canvas,sheet,score,shows,screens?'screens':cueSheet?'cues':'looks');
 status('Ready · '+count+' views');
 $('save').onclick=()=>sheet.toBlob(blob=>save(blob,prefix+(screens?'-screens':cueSheet?'-cues':'-views')+'.jpg'),'image/jpeg',.96);
 $('encode').onclick=async()=>{
  try{
   const output=[];let err;
   const enc=new VideoEncoder({output:c=>{const a=new Uint8Array(c.byteLength);c.copyTo(a);output.push(a)},error:e=>err=e});
   const reel=config.has('reel')?highlights(TRACKS):null;
   const fps=30,start=Number(config.get('start')||0);
   const frames=reel?reel.length*clipSeconds*fps:Math.round(Number(config.get('duration')||score.duration)*fps);
   enc.configure({codec:'avc1.420028',avc:{format:'annexb'},width:1280,height:720,bitrate:12500000,framerate:fps,latencyMode:'realtime'});
   for(let i=0;i<frames;i++){
    if(reel){
     const clip=reel[Math.floor(i/(fps*clipSeconds))];
     stage.frame(clip.track.map,clip.show,clip.start+i%(fps*clipSeconds)/fps,0,false);
    }else stage.frame(score,shows[0],start+i/fps,0,false);
    const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps)});
    enc.encode(frame,{keyFrame:i%60===0});frame.close();
    if(enc.encodeQueueSize>10)await enc.flush();
    if(i%15===0){status('Frame '+i+' / '+frames);await new Promise(r=>setTimeout(r,1))}
    if(err)throw err;
   }
   await enc.flush();enc.close();if(err||output.length!==frames)throw err||Error('Incomplete capture');
   save(new Blob(output,{type:'application/octet-stream'}),reel?'Resonance-reel.h264':prefix+'.h264');status('Complete · '+frames+' frames');
  }catch(e){status(e.message)}
 };
 if(config.has('save'))$('save').click();
 if(config.has('film')||config.has('reel'))$('encode').click();
}
run().catch(e=>status(e.stack||e.message));
