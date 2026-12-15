import {projection} from './depth.js';
import {celebrations} from './celebration.js';
import {letterpress,letterDust,lyricBox,lyricFocus} from './letters.js';
import * as T from 'three';
import {engine,uniforms,sky} from './render.js';
import {architecture} from './stage.js';
import {audience,headliner} from './people.js';
import {lighting} from './light.js';
import {reveals} from './reveals.js';
import {sample} from '../plugins/festival/director.js';
import {clamp} from '../plugins/festival/music.js';
const {sin,cos}=Math;
const col=h=>new T.Color('#'+h);
export const views=['Director','Front row','Main stage','Flyover','DJ booth','Side stage','Orbit'];
export function concert(canvas){
 const {scene,camera,renderer,render,resize}=engine(canvas);
 const press=letterpress(),typeInfo=new T.Vector4(),wordBox=new T.Vector4(),strike=new T.Vector2();
 const lyricPanel=new T.Vector3();
 const emptyNotes=new Float32Array(16);
 const u=uniforms({lyricPanel,themeNotes:emptyNotes,themeStrength:0,themePhase:0,hasBalls:0,catchers:Array.from({length:4},()=>new T.Vector4()),sceneId:0,words:press.texture,typeInfo,wordBox,strike,melody:new Float32Array(8),panorama:0,recall:0,firstId:0,stillness:0,
  screenFocus:0,screenGain:1,storyTime:0,sceneAge:0,speed:1,stageSize:10,chapter:0,passage:-1,clock:0,light:1,front:0,surge:0,bass:0,air:0,hit:0,bar:0,folds:0,twist:0,face:0,wing:0,shine:0,morph:0,tone:0,accent:0,tide:0,wave:0,pixels:900,A:null,B:null,C:null});
 sky(scene,u);const stage=architecture(scene,u),beams=lighting(scene,u,stage),dj=headliner(scene,u),fx=reveals(scene,u);
 audience(scene,u);const extras=celebrations(scene,u),depth=projection(scene,u);
 const dust=letterDust(scene,u);
 const orbit={yaw:0,pitch:.13,radius:69};
 function frame(map,show,t,view,calm,poster=false){
  const f=sample(map,show,t,calm);
  if(poster){
   Object.assign(f,{beat:2.1,t:5.4,force:.42,intensity:.85,bass:.72,air:.59,level:.61,energy:.76,hit:.2});
   f.s={...show.sections[0],laser:show.soft?-1:0};f.poster=true;
  }
  const {s,cut,opening,force,beat,build,surprise,lights:L,screen:V}=f;
  if(poster){V.gain=1;V.quiet=0;V.focus=.35}
  f.washout=(1-.46*V.focus)*(1-.95*V.quiet);
  const type=V.type;
  f.lyricFocus=lyricFocus(show.hooks,t);
  lyricPanel.set(0,0,0);
  const size=show.id===1?8.18:show.id===6?10.6:10.1;
  const isolate=type?.cue.styleId===4&&!calm&&V.id===4?Math.min(type.enter,type.exit):0;
  if(type){
   const {cue,part,amount}=type,edges=press.paint(cue);
   const width=cue.wide?Math.min(3.36,26.4/size):.948;
   const height=cue.wide?Math.min(.83,4.25/cue.word.length):Math.min(.51,1.95/cue.word.length);
   typeInfo.set(cue.styleId,poster?1:type.enter,poster?1:type.exit,type.phase);
   if(V.hook?.word){
    const box=lyricBox(show.id,edges.aspect??cue.word.length*.68);
    lyricPanel.set(1,box.angle,box.center);
    wordBox.set(box.x,box.y,-1,1);
   }else wordBox.set(width,height,edges[part],edges[part+1]);
   strike.set(poster?1:amount,calm?0:1);
   f.washout*=1.-.98*isolate;
   if(cue.phrase)f.washout*=.42;
  }else typeInfo.set(-1,0,0,0);
  dust(!!type&&!V.hook&&V.id===4&&type.cue.styleId===3&&!calm&&V.quiet<.1);
  const [a,b,c]=show.palette.map(col);
  const eclipse=f.reveal?.effect==='Eclipse'?opening*clamp((f.age-1.3)/1.7)*clamp((6-f.age)/1.4):0;
  const accent=clamp(s.act*.14+opening*.67+.23*surprise);
  let A=a.clone().lerp(c,accent*.7),B=b.clone().lerp(a,.17*(1+sin(f.t*.31))),C=c;
  // Switch the whole rig on the attack. Hold the new hues through the
  // answering phrase before easing back to the recording's base palette.
  if(L.wash){
   const warm=a.r>a.b;
   const contrast=warm?['52ffdb','3851ff','e5fbff']:['ff5324','ff1067','ffe699'];
   const finale=warm?['ed3eff','4430ff','ffbba6']:['39ffb8','166aff','ffef92'];
   const [x,y,z]=[contrast,['d4edff',show.palette[2],show.palette[1]],finale][L.shift-1].map(col);
   A.lerp(x,L.wash);B.lerp(y,L.wash);C.lerp(z,L.wash);
  }
  if(eclipse>.01){A.multiplyScalar(1-.87*eclipse);B.multiplyScalar(1-.87*eclipse);C=new T.Color(1,.22,.03)}
  const tide=f.reveal?.effect==='Tide'?opening:0;
  const wave=V.wave>1.5?10+(V.wave-1.5)*15:build>0?9+80*(1-build):tide?10+f.age*8:((f.t*7.8)%110)-12;
  const lead=f.reveal?.effect;
  const behind=(lead==='Drones'||lead==='Fireworks')?.51:lead==='Tide'?.77:0;
  const front=clamp(L.phase/1.9),surge=L.phase>=0&&L.phase<1.9?L.weight*(1-front):0;
  const values={A,B,C,front,surge,sceneId:V.id,storyTime:V.time,melody:V.pitch,stageSize:size,
   themeNotes:V.theme?.notes||emptyNotes,themeStrength:V.theme?.gain||0,themePhase:V.theme?.phase||0,
   panorama:V.panorama,recall:V.echo,firstId:V.first,stillness:V.quiet,screenGain:V.gain,
   sceneAge:V.age,screenFocus:V.focus,speed:V.speed,chapter:V.progress,passage:V.wave,
   clock:f.t,light:f.washout*f.intensity*(1-.55*eclipse)*(1-behind*opening),bass:f.bass,air:f.air,hit:force,bar:beat,folds:show.symmetry,twist:show.phase,
   face:s.face,wing:s.wing,shine:opening*.12+.09*f.mid,morph:opening,tone:f.note,accent,tide,wave,pixels:canvas.height};
  for(const key in values)u[key].value=values[key];
  // Reduce Motion uses still camera positions with the same editorial cuts.
  const q=clamp((t-cut.t)/(cut.end-cut.t)),side=view?1:cut.side,drift=calm?0:sin(.16*t);
  const v=poster?0:view?[0,2,0,3,5,1,6][view]:cut.mode;
  f.shot=['Main stage','Side stage','Front row','Flyover','Stage left','DJ booth','Orbit'][v];
  let pos=[0,8.2,73],aim=[0,13.0,0],angle=44;
  const p=calm?.5:view?.5+.44*drift:q;
  if(v===0){pos=[poster?0:drift*6,poster?6.2:8+2.7*sin(t*.17),poster?70:70+3*cos(t*.12)+opening*9];aim=[0,poster?13.8:13.7+opening*2.4,0]}
  if(v===0&&calm&&!poster){pos=[0,8.2,73];aim=[0,13.7,0]}
  if(v===1){pos=[side*(41-14*p),7+p*9,45+7*p];aim=[side*4,11,0];angle=48}
  if(v===2){pos=[7*drift,2.35+.52*p,27+p*8];aim=[0,9,1];angle=54}
  if(v===3){pos=[side*(27-52*p),29+5*cos(p*3.14),65+21*p];aim=[0,9,10];angle=43}
  if(v===4){pos=[side*(21-15*p),5+6*p,42-6*p];aim=[0,10,1];angle=46}
  if(v===5){pos=[side*(2.3-3.6*p),6.81+p*.77,10.15-.52*p];aim=[0,6.56,4.3];angle=24}
  if(v===6){const {yaw,pitch,radius}=orbit;pos=[radius*sin(yaw)*cos(pitch),10+radius*sin(pitch),radius*cos(yaw)*cos(pitch)];aim=[0,11,0]}
  if(!calm&&(lead==='Fireworks'||lead==='Drones')&&v===0){aim[1]+=5.2*opening;angle+=5*opening}
  if(lead==='Tide'&&v===0&&!view&&!calm){
   const fly=opening*clamp(f.age/4);
   pos[1]+=27*fly;aim[1]-=7*fly;aim[2]+=18*fly;pos[2]+=10*fly;
  }
  if(!view&&!poster&&!calm&&v===0&&V.burst>0){
   pos[2]-=V.burst*9.;aim[1]-=V.burst*(aim[1]-14.);
  }
  if(v===3&&!view&&!calm&&show.crowd?.kind==='balls'&&cut.t<show.crowd.at+show.crowd.length&&cut.end>show.crowd.at){
   const f=clamp((t-show.crowd.at)/show.crowd.length);
   pos=[5.5*cos(Math.PI*f),17+2*f,73+2*f];aim=[0,8,20];angle=48;
  }
  if(v===0&&!view&&!poster&&!calm&&f.lyricFocus){
   // Tighten the directed shot to compensate for using just the center LCD.
   // Manual and reduced-motion cameras retain their original framing.
   const focus=f.lyricFocus;
   pos[2]+=(54+3*drift-pos[2])*focus;
   pos[1]+=(10+drift-pos[1])*focus;
   aim[1]+=(13.1-aim[1])*focus;
   aim[2]*=1-focus;
   angle+=(41-angle)*focus;
  }
  camera.fov=Math.min(96,angle+Math.max(0,1.55-camera.aspect)*(v===5?13:26));
  camera.updateProjectionMatrix();camera.position.set(...pos);camera.lookAt(...aim);
  stage.update(f);extras(f);depth(f);dj(f);beams(f,camera);fx(f);
  render(calm?.75:.97,L.visibility*(poster?1:f.finish));
  return f;
 }
 return {frame,renderer,resize,orbit};
}
