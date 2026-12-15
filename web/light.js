import * as T from 'three';
import {shader,noise} from './render.js';
import {beamPose} from '../plugins/festival/lighting.js';
import {laserScan,tau} from '../plugins/festival/rig.js';
const {cos,sin}=Math;
const additive={blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide};
export function lighting(scene,u,stage){
 // Camera-facing slices of a widening beam in world space. Sample moving
 // haze along the projected path and preserve depth against stage surfaces.
 const g=new T.BufferGeometry(),count=600;
 const attr=(name,n)=>{
  const a=new T.BufferAttribute(new Float32Array(count*6*n),n);g.setAttribute(name,a);return a;
 };
 const pos=attr('position',3),uv=attr('uv',2),tint=attr('tint',3),kind=attr('kind',1);
 const beams=new T.Mesh(g,shader(u,`
 attribute float kind;attribute vec3 tint;varying vec2 v;varying vec3 col,p;varying float k;
 void main(){p=position;v=uv;col=tint;k=kind;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,`
 varying vec2 v;varying vec3 col,p;varying float k;uniform float clock;
 ${noise}
 void main(){
  float y=v.y,x=abs(v.x);
  float density=.26+.94*noise(vec2(p.x*.21+p.z*.061-clock*.35,p.y*.24+p.z*.13));
  density*=.66+.67*noise(p.xy*.62+vec2(-clock*.4,p.z*.1));
  float b=k>.5?(.65*exp(-x*x*9.)+.15*(1.-x)):exp(-x*x*3.)*(.48+smoothstep(.75,.12,x)*.43);
  b*=1.-smoothstep(.54,1.,y);
  b*=k>.5?1.-.52*y:1./(1.+5.*y);
  gl_FragColor=vec4(col*b*density,1.);
 }`,additive));
 beams.frustumCulled=false;beams.renderOrder=4;scene.add(beams);
 const cam=new T.Vector3(),start=new T.Vector3(),finish=new T.Vector3(),side=new T.Vector3(),eye=new T.Vector3(),p=new T.Vector3();
 const indices=[-1,1,1,-1,1,-1],top=[0,0,1,0,1,1];
 let n=0;
 function line(x,y,z,dx,dy,dz,r0,r1,color,power,hard=0){
  start.set(x,y,z);finish.set(dx,dy,dz);
  side.crossVectors(finish,eye.copy(cam).sub(start)).normalize();
  finish.add(start);
  for(let i=0;i<6;i++){
   const j=indices[i],v=top[i];
   p.copy(v?finish:start).addScaledVector(side,(v?r1:r0)*j);
   pos.setXYZ(n,p.x,p.y,p.z);uv.setXY(n,j,v);kind.setX(n,hard);tint.setXYZ(n,color.r*power,color.g*power,color.b*power);n++;
  }
 }
 const glow=new T.BufferGeometry(),q=new T.BufferAttribute(new Float32Array(600),3),c=new T.BufferAttribute(new Float32Array(600),3);
 glow.setAttribute('position',q);glow.setAttribute('tint',c);
 const lights=new T.Points(glow,shader(u,`
 attribute vec3 tint;varying vec3 col;uniform float pixels;
 void main(){col=tint;vec4 view=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*view;gl_PointSize=clamp(5.5*pixels/(-view.z),2.,190.);}`,`
 varying vec3 col;void main(){vec2 v=gl_PointCoord-.5;float r=length(v);gl_FragColor=vec4(col*(exp(-r*14.)+2.*exp(-r*r*1210.)+.38*exp(-abs(v.y)*153.-r*8.)),1.);}`,additive));
 lights.frustumCulled=false;lights.renderOrder=7;scene.add(lights);
 let m=0;
 function flare(x,y,z,color,power){q.setXYZ(m,x,y,z);c.setXYZ(m++,color.r*power,color.g*power,color.b*power)}
 const tmp=new T.Vector3();
 return (f,camera)=>{
  cam.copy(camera.position);n=0;m=0;
  const {s,t,show,beat,force,build,opening,intensity:I,surprise,calm}=f;
  const A=u.A.value,B=u.B.value,C=u.C.value;
  const L=f.lights,{kick,spark,punch,dip}=L;
  const w=L.weight;
  // Move on the front of the beat, then settle. There is no free-running
  // cycle under a rest. Low percussion drives deck heads, tops drive chases.
  const step=Math.floor(beat),phase=beat-step;
  const clock=step+.27*phase+.73*(1-(1-phase)**4);
  const time=(f.poster?4.23:calm?t*.33:clock*Math.PI/8)+show.phase;
  const response=f.poster?1:calm?.8:Math.min(1,.16+1.23*f.level+.29*f.air);
  const power=I*response*(1-.56*dip)*f.washout;
  const relay=f.screen.wave;
  if(relay>.4&&relay<4.2){
   for(const side of [-1,1])for(let j=0;j<8;j++){
    const t=relay-.4-.22*j,level=Math.sin(Math.PI*Math.min(1,Math.max(0,t/1.8)));
    if(!level)continue;
    const x=side*(5.+j*4.1);
    line(x,3.4,7.5,side*(3+12*t),32-15*t,46,.04,.22,C,level*2.1,1);
    flare(x,3.4,7.5,C,level*2.);
   }
  }
  const chase=clock*Math.PI/2;
  const bank=(row,d)=>calm?.55:(.5+.5*cos(chase-4.8*row+d*1.57))**4;
  const aim=(d,row,u,x,y)=>beamPose(L,d,row,u,x,y);
  for(const [i,g] of stage.mounts.entries()){
   tmp.set(0,(g.userData.top+.37)*g.scale.y,.4).applyQuaternion(g.quaternion).add(g.position);
   const {x,y,z}=tmp,d=Math.sign(x),k=i%9,row=k/8;
   const spin=time*.5+.32*k;
   const on=bank(row,d);
   const beam=power*(.21+.54*on+.24*w+(.18+on)*spark+.40*punch);
   const color=k%3?A:B;
   const [dx,dy]=aim(d,row,2*row-1,d*(13+47*sin(spin)),40+25*cos(spin));
   flare(x,y,z,color,beam*2.);
   line(x,y,z,dx,dy,-21+46*sin(time*.5)*(1-w),.17,2.73,color,.46*beam);
  }
  for(const [x,y,z] of stage.towers){
   const [dx,dy]=aim(Math.sign(x),1,.45,-x,21+17*sin(time+z));
   line(x,y,z,dx,dy,-42,.23,4.8,B,power*(.26+.36*spark+.31*punch));
  }
  for(let i=0;i<32&&[0,1,3].includes(show.id);i++){
   const a=tau*i/32+time*.046;
   const radius=show.id===1?9.24:11.44,x=radius*cos(a),y=14.1+radius*sin(a),color=i%2?B:C;
   const scan=(.5+.5*sin(4*a+(calm?time:chase)))**3;
   const beam=power*(.23+.58*scan+.66*scan*spark+.55*kick+.4*punch);
   flare(x,y,1.49,color,beam);
   if(y>9.1){
    const [dx,dy]=aim(Math.sign(x),Math.abs(cos(a))*.65,sin(a),cos(a)*(25+20*sin(time)),sin(a)*31);
    line(x,y,1.36,dx,dy,46,.12,2.3,color,beam*.24);
   }
  }
  const spectacle=f.reveal?.effect;
  const mode=spectacle==='Unfold'&&opening>.04?2:s.laser;
  const lead=opening*Number(['Tide','Drones','Fireworks','Rain','Bloom'].includes(spectacle));
  const intro=f.poster?1:Math.max(w,Math.min(1,Math.max(0,(t-3.6)/2.2)));
  const gate=mode<0?w:1;
  const laserPower=(f.screen.type?.cue.phrase ? .45 : 1)*intro*gate*(1-.9*lead*(1-w))*(show.soft?.48:1)*(calm?.4:1)
    *(1-.91*build*(1-w))*(1-.71*dip);
  for(const side of [-1,1])for(let i=0;i<6;i++){
   const x=side*(4.9+i*5.4),y=3.39+.18*sin(i),z=7.49,row=i/5;
   const col=i%2?B:A,scan=bank(row,side);
   const [dx,dy]=aim(side,row,row*2-1,side*24*sin(time+i*.51),15+17*scan+6*kick);
   flare(x,y,z,col,power*(.38+1.6*scan+kick+1.2*punch));
   line(x,y,z,dx,dy,31,.16,2.7,col,power*(.08+.29*scan+.29*kick+.19*w));
   if(i%2===1||!laserPower)continue;
   if(show.id!==0&&((i===0&&show.id%2)||(i===4&&show.id%2===0)))continue;
   const density=show.soft?6:show.id===0?15:10;
   const turn=sin(time*.5+i*.87+(s.cue==='Mirror'?side*surprise:0));
   const scale=laserPower*power*(1-.23*punch)*(.39+.30*force+.55*kick+.20*spark+.45*opening+.42*w);
   for(let k=0;k<density;k++){
    const u=k/(density-1),[a,b]=laserScan(Math.max(0,mode),u,time*.75+i);
    const x1=side*((i===0?8:-18)+a*(16+9*turn+kick*5)+turn*18);
    const y1=12+6*turn+b*(12+7*opening)+(i===0?11:0)+f.air*5;
    const [tx,ty]=aim(side,row,u*2-1,x1,y1);
    const color=(k+1)%5===0?C:i===2?B:A;
    const energy=scale*(.50+.5*sin((calm?time:chase*.5)+k*.31+i)**2);
    line(x,y,z,tx,ty,50,.035,.125,color,energy*1.9,1);
    line(x,y,z,tx,ty,50,.063,.5,color,energy*.099,1);
   }
  }
  if(laserPower)for(const d of [-1,1])for(let k=0;k<12;k++){
   const x=35*d,y=12.6,z=1.1,phase=time*.5+k*.056;
   const l=laserPower*power*(.25+.48*surprise+.34*spark+.4*w);
   const [dx,dy]=aim(d,1,k*2/11-1,-d*(17+34*cos(phase)),23+23*sin(phase));
   line(x,y,z,dx,dy,-34,.046,.18,k%3?A:C,l*2.7,1);
  }
  for(const a of [pos,uv,kind,tint,q,c])a.needsUpdate=true;
  g.setDrawRange(0,n);glow.setDrawRange(0,m);
 };
}
