import * as T from 'three';
import {shader} from './render.js';
import {ballAt} from '../plugins/festival/encore.js';
import {rng} from '../plugins/festival/director.js';

function confetti(scene,u){
 const n=5600,g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 g.instanceCount=n;
 const r=rng(695);
 for(const key of ['launch','sheet']){
  g.setAttribute(key,new T.InstancedBufferAttribute(Float32Array.from({length:n*4},()=>r()),4));
 }
 const age={value:0},period={value:0},seed={value:0};
 const pieces=new T.Mesh(g,shader({...u,age,period,seed},`
  attribute vec4 launch,sheet;
  uniform float age,period,seed;
  uniform vec3 A,B,C;
  varying vec3 ink;
  void main(){
   float id=float(gl_InstanceID);
   float port=mod(id,8.)-3.5;
   vec4 r=fract(launch+seed);
   // Centre first. Separate outer jets by a subdivision of the local beat.
   float delay=(abs(port)-.5)*period*.45+r.w*.205;
   float t=max(.0,age-delay);
   float drag=1.05+.65*sheet.y;
   float lift=22.+20.*r.x;
   float top=log(1.+lift*drag/9.81)/drag;
   float up=min(top,t),fall=max(0.,t-top);
   float height=(lift+9.81/drag)*(1.-exp(-drag*up))/drag-up*9.81/drag;
   // After the ascent the broad face catches air and approaches terminal speed.
   float v=3.2+sheet.z*2.5;
   height-=v*(fall-v*(1.-exp(-9.81*fall/v))/9.81);
   vec3 p=vec3(port*8.7,3.45+height,7.75);
   p.xz+=vec2((r.y-.5)*25.-port*1.4,3.+21.*r.z)*(1.-exp(-1.32*t));
   p.x+=fall*.85+(.6*sin(t*4.+sheet.x*31.)+.42*cos(p.z*.35+t*1.6))*min(1.,t);
   p.z+=.58*sin(sheet.z*31.+t*3.8)*min(1.,t);
   float roll=sheet.x*36.+t*(5.+11.*r.x);
   float yaw=sheet.w*35.+t*(3.+r.z*5.);
   vec3 x=vec3(cos(yaw),.0,sin(yaw)),y=vec3(-sin(yaw)*sin(roll),cos(roll),cos(yaw)*sin(roll));
   float flutter=.12+.14*sheet.w;
   vec3 normal=cross(x,y);
   float face=abs(dot(normal,normalize(cameraPosition-p)));
   vec3 light=normalize(vec3(-port,1.,-.3)+normalize(cameraPosition-p)*3.);
   float spec=pow(abs(dot(normal,light)),18.);
   vec3 base=sheet.z<.26?A:sheet.z<.49?B:sheet.z<.72?C:sheet.z<.89?vec3(1.,.48,.046):vec3(.85,.9,1.);
   ink=base*(.52+face*.81)+vec3(1.,.95,.68)*spec*2.2;
   float size=smoothstep(.0,.07,t)*smoothstep(1.9,3.05,p.y)*smoothstep(9.,7.6,age);
   p+=(x*position.x*.46+y*position.y)*flutter*size;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,`varying vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}`,{side:T.DoubleSide}));
 pieces.frustumCulled=false;scene.add(pieces);
 return f=>{
  pieces.visible=f.celebration?.kind==='confetti';
  if(!pieces.visible)return;
  age.value=f.t-f.celebration.at;period.value=f.celebration.period;
  seed.value=(f.celebration.seed%997)/997;
 };
}

function inflatables(scene,u){
 const geometry=new T.SphereGeometry(1,72,40);
 const balls=Array.from({length:4},(_,i)=>{
  const ball=new T.Mesh(geometry,shader({...u,style:{value:i}},`
   varying vec3 p,n;varying vec2 v;
   void main(){
    v=uv;p=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,`
   uniform vec3 A,B,C;uniform float style,hit;
   varying vec2 v;varying vec3 p,n;
   void main(){
    float sector=fract(v.x*8.);
    float seam=1.-smoothstep(.0,.032,min(sector,1.-sector));
    float cap=abs(v.y-.5);
    vec3 color=vec3(.94,.94,.89);
    if(mod(floor(v.x*8.),2.)<1.){
     float panel=mod(floor(v.x*4.)+style,4.);
     color=panel<1.?vec3(1.,.045,.022):panel<2.?vec3(.004,.45,1.):panel<3.?vec3(1.,.69,.016):vec3(.011,.73,.29);
    }
    color*=1.-.43*seam;
    color=mix(color,vec3(.89,.91,.93),smoothstep(.432,.44,cap));
    vec3 eye=normalize(cameraPosition-p),light=normalize(vec3(-.4,.73,.47));
    vec3 N=normalize(n);
    float edge=pow(1.-max(0.,dot(N,eye)),3.);
    vec3 stage=normalize(vec3(0.,17.,0.)-p);
    vec3 lumen=mix(A,B,.5+.48*sin(p.x*.17+style));
    vec3 lit=color*(.123+.55*max(0.,dot(N,light)))+color*lumen*.25;
    lit+=lumen*(.4+.30*hit)*max(0.,dot(stage,N))+C*.35*edge;
    lit+=vec3(1.,.95,.81)*pow(max(0.,dot(N,normalize(light+eye))),80.)*1.8;
    lit+=A*pow(max(.0,dot(N,normalize(stage+eye))),31.);
    gl_FragColor=vec4(lit*.58,1.);
   }`));
  scene.add(ball);return ball;
 });
 return f=>{
  const cue=f.celebration;
  u.hasBalls.value=cue?.kind==='balls'?1:0;
  balls.forEach((ball,i)=>{
   const hand=u.catchers.value[i];
   hand.set(0,0,0,0);
   const pose=cue?.kind==='balls'?ballAt(cue.paths[i],f.t-cue.at):null;
   ball.visible=!!pose;
   if(!pose)return;
   const {x,y,z,radius,spin,dir,compression}=pose;
   const scale=radius;
   ball.position.set(x,y,z);
   ball.rotation.set(.29*spin,dir+i+spin,spin*.74);
   ball.scale.setScalar(scale);
   ball.scale.y*=1.-compression;
   hand.set(x,z,Math.max(0,1-(y-radius-2.15)*.44),scale);
  });
 };
}
export function celebrations(scene,u){
 const paper=confetti(scene,u),balls=inflatables(scene,u);
 return f=>{paper(f);balls(f)};
}
