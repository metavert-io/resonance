import * as T from 'three';
import {shader} from './render.js';
import {rng} from '../plugins/festival/director.js';
const names=['Fireworks','Flame','Fountains','Drones','Rain','Bloom','Tide'];
export function reveals(scene,u){
 const r=rng(698),g=new T.BufferGeometry();
 const data=new Float32Array(16800*4);
 for(let i=0;i<data.length;i++)data[i]=r();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(data.length/4*3),3));
 g.setAttribute('random4',new T.BufferAttribute(data,4));
 const mode={value:0},age={value:0},beats={value:0};
 const mat=shader({...u,mode,age,beats},`
 uniform float mode,clock,age,beats,pixels,folds,morph,bar;
 uniform vec3 A,B,C;attribute vec4 random4;varying vec3 col;
 const float tau=6.283185;
 void main(){
  vec4 r=random4;float id=float(gl_VertexID);
  float n=mod(id,16.),a=tau*r.x,k=2.*r.y-1.,l=sqrt(1.-k*k);
  vec3 d=vec3(l*cos(a),k,l*sin(a));
  vec3 p=vec3(0);float size=.1,power=0.;col=mix(A,C,r.z);
  if(mode<.5){
   float delay=floor(n*.5)*2.+mod(n,2.)*.5;
   float t=(beats-delay)*age/max(.001,beats)-r.w*.073;
   vec3 o=vec3((mod(n,2.)-.5)*(27.+41.*abs(cos(n*7.))),25.+6.*sin(n*1.63),-9.-13.*abs(cos(n*4.)));
   float speed=10.+7.*r.z;
   float travel=(1.-exp(-.76*t))/.76;
   p=o+d*speed*travel-vec3(0.,2.45*t*t,0.);
   power=step(0.,t)*exp(-1.22*max(t,0.))*smoothstep(2.75,1.2,t)*6.;
   col=mix(mod(n,3.)<1.?B:C,vec3(1.,.81,.46),r.w*.79);
   size=.16+.13*r.z;
  }else if(mode<2.5){
   float t=fract(r.w+age*1.14);
   float x=(n-7.5)*4.9;
   float beat=beats-.29*(abs(n-7.5)-.5);
   float burst=step(0.,beat)*(1.-smoothstep(.30,1.55,mod(beat,4.)));
   float v=mode<1.5?12.:17.;
   p=vec3(x,3.25,7.)+vec3(d.x*t*1.4,v*t*(.85+.41*r.z)-4.9*t*t,d.z*t*2.);
   if(mode<1.5){
     size=(.38+.65*r.x)*(1.-.52*t);power=burst*1.3*(1.-t);
     col=mix(vec3(1.,.61,.08),vec3(1.,.025,.002),t);
   }else{
     size=.094;col=mix(C,vec3(1.,.82,.52),r.z);power=3.4*burst*(1.-t);
   }
  }else if(mode<3.5){
   float phi=tau*fract(id/480.),j=floor(id/480.);
   float radius=23.+5.*sin(folds*phi+age*.73)+j*3.45;
   float rise=smoothstep(0.,3.8,age-j*.34);
   p=mix(vec3((r.y-.5)*106.,2.,-15.*r.z),vec3(radius*cos(phi),24.+sin(phi)*(8.+j*1.7)+5.*sin(phi*folds+age),-14.+radius*sin(phi)*.43),rise);
   power=4.3;size=.24;col=mix(B,C,.5+.5*sin(age+phi*4.));
  }else if(mode<4.5){
   float y=fract(r.y-age*.26);
   p=vec3(92.*r.x-46.+1.6*sin(age+r.x*12.),31.*y+2.,-2.+r.z*18.);
   size=.09;power=3.*y*mod(n,2.);col=mix(A,vec3(.98,.8,.35),r.w);
  }else if(mode<5.5){
   float t=fract(r.w+.122*age);
   p=vec3((r.x-.5)*75.,3.,5.)+vec3(3.*sin(t*8.+a)+9.*t,74.*t-71.*t*t,38.*t*r.y);
   size=.145;power=.47+1.7*pow(abs(sin(age*6.+n)),6.);col=mix(C,B,r.z);
  }else{
   float t=fract(r.w+.17*age);
   p=vec3((r.x-.5)*93.,8.+4.*sin(r.x*12.+age*2.+t*3.)+13.*t,7.+r.y*66.);
   size=.078;power=1.58*(1.-t);col=mix(A,C,r.x);
  }
  vec4 view=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp(size*pixels/max(.1,-view.z),1.,64.);
  col*=power*min(1.,morph*5.);
 }`,`
 varying vec3 col;void main(){vec2 v=gl_PointCoord-.5;gl_FragColor=vec4(col*exp(-12.*dot(v,v)),1.);}`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const sparks=new T.Points(g,mat);sparks.frustumCulled=false;sparks.renderOrder=6;scene.add(sparks);
 return f=>{
  mode.value=names.indexOf(f.reveal?.effect);age.value=f.age;beats.value=f.revealBeat;
  sparks.visible=mode.value>=0&&age.value>=0;
  g.setDrawRange(0,mode.value===3?1920:16800);
 };
}
