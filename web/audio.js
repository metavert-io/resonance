// Keep music on the browser's native media path. One persistent element keeps
// playback permission, volume and system transport controls across song changes.
export function transport(media,onChange,onError){
 let url='',position=0,length=0,lastVolume=.76;
 function now(){
  if(!media.readyState)return position;
  if(media.ended)return length;
  return Math.min(length,Math.max(0,media.currentTime));
 }
 function seek(t){
  position=Math.min(length,Math.max(0,t));
  if(media.readyState)media.currentTime=Math.min(position,media.duration);
 }
 function attach(blob,duration){
  media.pause();
  const old=url;
  position=0;length=duration;
  url=URL.createObjectURL(blob);
  media.src=url;
  media.load();
  if(old)URL.revokeObjectURL(old);
 }
 function volume(v){
  v=Math.max(0,Math.min(1,v));
  if(v>0)lastVolume=v;
  media.volume=v;
  media.muted=v===0;
 }
 function toggleMute(){
  volume(media.muted||media.volume===0?lastVolume:0);
 }
 async function play(){
  if(now()>=length-.025)seek(0);
  const requested=url;
  try{
   // Call synchronously from the Play click, before awaiting any work.
   await media.play();
  }catch(e){
   if(url!==requested||e.name==='AbortError')return;
   media.pause();onChange(false);
   onError(e.name==='NotAllowedError'?'Press Play to enable audio.':'Could not play this track. '+e.message);
  }
 }
 media.addEventListener('loadedmetadata',()=>{if(position>0)seek(position)});
 media.addEventListener('playing',()=>{if(!media.paused)onChange(true)});
 media.addEventListener('pause',()=>{if(media.paused)onChange(false)});
 media.addEventListener('ended',()=>{if(media.ended)onChange(false)});
 media.addEventListener('error',()=>{
  if(!media.error)return;
  onChange(false);onError('Could not open the audio. Try another track or reload the player.');
 });
 return {attach,now,seek,volume,toggleMute,play,pause:()=>media.pause()};
}
export function embeddedTrack(encoded){
 const raw=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 return new Blob([raw],{type:'audio/mp4'});
}
