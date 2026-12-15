import {arrange} from '../plugins/festival/director.js';

export function proofShots(map,shows,kind){
 const show=shows[0],{chapters,reprise}=show.screens,extra=show.crowd;
 const moments=show.lighting.filter(c=>c.dark).slice(0,3);
 if(kind==='cues')return moments.flatMap(c=>[-1.5,-c.dark/2,.04,c.period*1.2].map(d=>[0,c.at+d,2,c.move]));
 if(kind==='screens')return [[0,0,0],[0,chapters[0].end*.44,2],
  ...chapters.slice(1).flatMap(c=>[-1.35,.35,2.4,8.9].map(dt=>[0,c.at+dt,2])),
  ...(extra?[2.1,4.77,6.1,8.2].map(dt=>[0,extra.at+dt,0]):[]),
  ...(reprise?[[0,reprise.source+3.8,2],[0,reprise.at+3.8,2]]:[])];
 return [[0,0,0],[0,map.duration*.07,1],[0,map.duration*.19,4],
  ...show.reveals.map((e,i)=>[0,e.at+Math.min(3,e.length/2),i===2?3:2]),
  ...[1,3,4,5,6,7].map((k,i)=>[k,(shows[k].reveals[i%3]?.at??map.duration*.46)+2,[2,2,0,2,5,6][i]])];
}

export function contact(stage,canvas,sheet,map,shows,kind){
 const shots=proofShots(map,shows,kind);
 const width=kind==='looks'?480:384,height=width*9/16,columns=kind==='looks'?3:4;
 sheet.width=width*columns;sheet.height=height*Math.ceil(shots.length/columns);
 const g=sheet.getContext('2d');
 for(const [i,[k,t,v,label]] of shots.entries()){
  const shot=stage.frame(map,shows[k],t,v,false,t===0);
  const x=i%columns*width,y=Math.floor(i/columns)*height;
  const caption=label||(kind==='looks'?shows[k].name:shot.celebration?.name||
   (shot.screen.theme?(shot.screen.theme.repeat?'Theme return':'Theme'):shot.screen.name));
  g.drawImage(canvas,x,y,width,height);
  g.fillStyle='#050813b0';g.fillRect(x,y+height-29,width,29);
  g.fillStyle='white';g.font='12px monospace';g.fillText(caption+' '+t.toFixed(2)+'s',x+10,y+height-10);
 }
 return shots.length;
}

// Bundle local stills into one download. Only the built-in maps are available here.
export async function proofs(stage,canvas,sheet,tracks,status,save){
 const images=[];
 for(const [index,{map,title}] of tracks.entries()){
  const shows=Array.from({length:8},(_,i)=>arrange(map,i));
  status('Drawing '+title);
  for(const kind of ['looks','cues','screens']){
   contact(stage,canvas,sheet,map,shows,kind);
   images.push(sheet.toDataURL('image/jpeg',.96));
  }
  const show=shows[0],cue=show.screens.chapters.at(-1);
  const times=[cue.at+3.6,show.crowd?show.crowd.at+6.1:cue.at+14];
  const theme=show.screens.reprise;
  if(theme)times.push(theme.source+4,theme.at+4);
  for(const time of times){
   stage.frame(map,show,time,0,false);
   images.push(canvas.toDataURL('image/jpeg',.97));
  }
  await new Promise(requestAnimationFrame);
 }
 typeProof(stage,canvas,sheet,tracks);
 images.push(sheet.toDataURL('image/jpeg',.96));
 save(new Blob([JSON.stringify(images)],{type:'application/json'}),'Resonance-proofs.json');
 status('Saved '+images.length+' images');
}

// Time real, completed WebGL frames. A pixel read fences GPU work. Sampling
// the same score out of order exercises the seek path and both quality levels.
export async function benchmark(stage,map,show,status){
 const gl=stage.renderer.getContext(),pixel=new Uint8Array(4),results=[];
 for(const width of [960,1920]){
  stage.resize(width,width*9/16,1);
  const cost=[];
  for(let i=0;i<65;i++){
   if(i%8===0){status('Rendering '+width+' · '+i+'/65');await new Promise(requestAnimationFrame)}
   const at=map.duration*((i*37)%65)/65;
   const start=performance.now();
   stage.frame(map,show,at,0,false);
   gl.readPixels(width/2,Math.floor(width*9/32),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL frame failed');
   if(i>=5)cost.push(performance.now()-start);
  }
  cost.sort((a,b)=>a-b);
  results.push(width+' px median '+cost[29].toFixed(1)+' ms, p95 '+cost[56].toFixed(1)+' ms');
 }
 status('60 frames per size · '+results.join(' · '));
}

export function typeProof(stage,canvas,sheet,tracks){
 const g=sheet.getContext('2d'),width=600,height=338;
 sheet.width=width*2;sheet.height=height*3;
 const shots=[[1,0,1],[1,0,2],[1,0,4],[0,7,0],[0,6,3],[2,2,2]];
 for(const [i,[index,edition,style]] of shots.entries()){
  const track=tracks[index],map=track.map,show=arrange(map,edition);
  const cue=show.screens.typography.cues.find(c=>c.styleId===style);
  const at=cue.at+Math.min(1.84,(cue.end-cue.at)*.63);
  stage.frame(map,show,at,2,false);
  const x=i%2*width,y=Math.floor(i/2)*height;
  g.drawImage(canvas,x,y,width,height);
  g.fillStyle='#050813d8';g.fillRect(x,y+height-29,width,29);
  g.fillStyle='white';g.font='13px monospace';
  g.fillText(cue.style+'  /  '+track.title+'  /  '+(edition+1)+'  /  '+at.toFixed(2)+'s',x+14,y+height-10);
 }
}
