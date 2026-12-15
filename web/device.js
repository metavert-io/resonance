// The native player owns the Music library and its queue. The stage only
// sees the selected item's clock, optional lyric tag and mono analysis mix.
export function ambientMap(duration,id){
 if(!Number.isFinite(duration)||duration<=0||duration>10800)throw Error('Unsupported duration');
 let seed=2166136261;
 for(const c of String(id))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const n=Math.ceil(duration*50),period=.74+(seed%23)/100;
 const beats=Array.from({length:Math.max(1,Math.ceil(duration/period))},(_,i)=>i*period);
 const lane=(base,amp,rate)=>Uint8Array.from({length:n},(_,i)=>base+amp*Math.sin(i*rate+(seed%73)));
 return {ambient:true,seed,duration,events:[],beats,bpm:Math.round(60/period),confidence:0,
  tone:{low:.15,high:.08,key:seed%12,contrast:.2},wave:Array(1200).fill(20),
  lanes:[lane(75,30,.012),lane(94,32,.021),lane(40,18,.017),lane(0,0,0),lane(140,43,.008)],
  notes:new Uint8Array(n)};
}

export function decodeMix(chunks){
 const size=chunks.reduce((n,c)=>n+c.length,0);
 if(!size||size%2||size>1201*24000)throw Error('Invalid audio mix');
 const mono=new Float32Array(size/2);
 let offset=0;
 for(const chunk of chunks){
  const view=new DataView(chunk.buffer,chunk.byteOffset,chunk.byteLength);
  for(let i=0;i<chunk.length;i+=2)mono[offset++]=view.getInt16(i,true)/32768;
 }
 return mono;
}

export function deviceClock(read=()=>performance.now()){
 let position=0,at=0,running=false;
 return {
  set(seconds,playing,latency=0){
   position=seconds;at=read()-Math.min(200,Math.max(0,latency));running=playing;
  },
  // Bound extrapolation so a stall or interruption freezes the show too.
  now(duration){return Math.min(duration,position+(running?Math.min(.42,(read()-at)/1000):0))}
 };
}

export function createDevice(onChange){
 const bridge=window.webkit?.messageHandlers?.resonance;
 const clock=deviceClock();
 let current=null,chunks=[],running=false,lastPaused=null,generation=-1,ready=false;
 const post=(action,params={})=>bridge?.postMessage({action,id:current?.id??0,...params});
 const setPlaying=value=>{
  if(value!==running){running=value;onChange(value)}
 };
 function release(){
  if(!current)return;
  post('stop');current=null;chunks=[];setPlaying(false);
 }
 return {
  get current(){return current},post,release,
  now:()=>clock.now(current.duration),
  seek(t){
   const seconds=Math.max(0,Math.min(current.duration,t));
   clock.set(seconds,running);post('seek',{seconds});
  },
  async receive(event,ui){
   const {type,id}=event;
   if(type==='loading'){
    if(id<=generation)return;
    generation=id;ready=false;
    current=event;chunks=[];lastPaused=null;clock.set(0,false);
    setPlaying(false);
    ui.loading();return;
   }
   if(!current||id!==current.id)return;
   if(type==='clock'){
    if(!ready||!Number.isFinite(event.time)||event.time<0)return;
    clock.set(event.time,event.running,event.sentAt?Date.now()-event.sentAt:0);setPlaying(event.running);
    if(!running&&event.time!==lastPaused)ui.refresh();
    lastPaused=running?null:event.time;
   }else if(type==='samples'){
    chunks.push(Uint8Array.fromBase64?Uint8Array.fromBase64(event.data):Uint8Array.from(atob(event.data),c=>c.charCodeAt(0)));
   }else if(type==='ready'){
    const item=current;
    let map,reason=event.reason;
    if(event.mapped){
     try{
      const decoded=decodeMix(chunks);chunks=[];
      map=await ui.analyze(decoded);
      if(!Number.isFinite(map.duration)||Math.abs(map.duration-item.duration)>Math.max(2,item.duration*.015)){
       reason='Recording length mismatch';map=null;
      }
     }catch{reason='Audio analysis failed';map=null}
    }
    if(id!==current?.id)return;
    chunks=[];
    if(!map){
     map=ambientMap(item.duration,item.seed);
     map.reason=reason||'Audio unavailable';
     if(!event.mapped&&event.guidance)map.guidance=event.guidance;
    }
    clock.set(0,false);ready=true;
    ui.ready(item,map,map.ambient?'':event.lyrics||'');
    post('play');
   }else if(type==='error'){
    release();clock.set(0,false);
    ui.fail(event.text);
   }
  }
 };
}
