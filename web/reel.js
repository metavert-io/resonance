import {arrange} from '../plugins/festival/director.js';

// One edit list for WebCodecs and the audio muxer. Show both kinds of
// visual event while leaving more room for the crowd to respond.
export const clipSeconds=8;
export function highlights(tracks){
 const passages=[],crowd=[],memory=[];
 for(const track of tracks){
  const show=arrange(track.map);
  function clip(cue,lead){
   const start=Math.max(0,Math.min(track.map.duration-clipSeconds,cue.at-lead));
   return {track,show,start,move:cue.name};
  }
  for(const chapter of show.screens.chapters.slice(1))passages.push(clip(chapter,2.95));
  if(show.crowd)crowd.push(clip(show.crowd,show.crowd.kind==='balls'?-2:.65));
  const motif=show.screens.reprise;
  if(motif&&!memory.length)memory.push(clip({at:motif.source,name:'Theme'},.4),clip(motif,.4));
 }
 // End on the slowest reveal.
 const finale=passages.pop();
 return [...passages,...memory,...crowd,...(finale?[finale]:[])];
}
