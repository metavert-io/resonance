import * as T from 'three';
import {shader} from './render.js';
import {rng} from '../plugins/festival/director.js';

// The star field overlaps the stage in real space. Strokes at the far
// end disappear behind the rim as the close ones sweep over the DJ.
export function projection(scene,u){
 const g=new T.BufferGeometry(),count=14200,rand=rng(34);
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:count*3},()=>rand()),3));
 const strength={value:0},travel={value:0};
 const dust=new T.Points(g,shader({...u,strength,travel},`
 uniform float storyTime,pixels,hit,strength,travel;
 uniform vec3 A,B,C;
 varying vec3 tint;
 void main(){
  vec3 r=position;
  float lane=mod(float(gl_VertexID),5.);
  float orbit=r.x*6.283185;
  float radius=(1.+28.*r.y*r.y)*(.76+.24*travel);
  float a=lane*1.25664+2.45*log(radius)+storyTime*.53+(.8-r.y)*r.z;
  float depth=(r.z-.47)*(4.+18.*travel);
  vec3 p=vec3(radius*cos(a),radius*sin(a)*.34+.12*radius*cos(a),depth+1.2);
  p.y+=14.1+.66*sin(orbit+storyTime);
  p.z+=travel*9.*(1.-r.y);
  vec4 view=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp((.033+.14*r.x*r.x)*pixels/max(.1,-view.z),1.,9.);
  tint=mix(mix(A,B,r.y),C,step(.9,r.z))*(.06+.51*r.x*r.x+.38*hit)*strength;
 }`,`varying vec3 tint;void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(tint*exp(-14.*dot(p,p)),1.);}`,
 {transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 dust.frustumCulled=false;dust.renderOrder=5;scene.add(dust);
 const cluster=new T.Group();scene.add(cluster);
 const geo=new T.OctahedronGeometry(1);
 const crystal=shader(u,`
 varying vec3 n,p;
 void main(){
  n=normalize(mat3(modelMatrix)*normal);
  p=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,`
 varying vec3 n,p;uniform vec3 A,B,C;uniform float hit;
 void main(){
  vec3 eye=normalize(cameraPosition-p);
  vec3 v=reflect(-eye,normalize(n));
  float glass=.6+.4*sin(dot(v,vec3(6.,10.,7.)));
  float spec=pow(abs(v.y),13.);
  vec3 c=mix(A,B,glass)*(.046+.95*glass)+mix(C,vec3(1.),.6)*spec;
  gl_FragColor=vec4(c*(.5+.4*hit),1.);
 }`);
 const trim=new T.LineBasicMaterial({color:0xd1faff,transparent:true,opacity:.64});
 const wire=new T.EdgesGeometry(geo);
 const shards=Array.from({length:18},()=>{
  const shard=new T.Mesh(geo,crystal);
  shard.add(new T.LineSegments(wire,trim));cluster.add(shard);return shard;
 });
 return f=>{
  const s=f.screen;
  const active=(s.id===2||s.id===1&&s.burst>.02)&&!f.poster&&!f.calm;
  dust.visible=active;
  cluster.visible=active&&s.id===2&&s.burst>.001;
  if(!active)return;
  travel.value=s.burst;
  strength.value=(s.id===2?.51+.59*s.burst:.59*s.burst)*(1-s.quiet);
  if(cluster.visible){
   cluster.position.set(0,14.1,.21+6.8*s.burst);
   cluster.rotation.z=s.time*.79;
   for(const [j,shard] of shards.entries()){
    const a=j*Math.PI/9,ring=5.4+Math.sin(6*a+s.time)*1.3+s.burst*6.;
    shard.position.set(ring*Math.cos(a),ring*Math.sin(a)*.73,Math.sin(4.*a+s.time)*3.);
    shard.rotation.set(.54*Math.sin(a+s.time),s.time+j,a+Math.PI/2);
    const scale=s.burst*(1.02+f.bass*.68);
    shard.scale.set(.61*scale,scale*(1.03+1.63*s.pitch[j%8]),.53*scale);
   }
  }
 };
}
