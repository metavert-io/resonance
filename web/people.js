import * as T from 'three';
import {buildBody} from 'daedala/solvers/body';
import {humanFigure} from 'daedala/solvers/crowd';
import {solveTwoBone} from 'daedala/solvers/gait';
import {shader} from './render.js';
import {group,place,batch} from './stage.js';
import {rng} from '../plugins/festival/director.js';
const {sin,cos}=Math;
function body(fig,cell,instanced=true){
 const b=buildBody({parts:fig.parts,cell,blend:.022,skinBlend:.022});
 const g=instanced?new T.InstancedBufferGeometry():new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(b.positions,3));g.setAttribute('normal',new T.BufferAttribute(b.normals,3));
 g.setIndex(new T.BufferAttribute(b.indices,1));
 g.setAttribute('joints',new T.BufferAttribute(b.skinIndex,4));g.setAttribute('weights',new T.BufferAttribute(b.skinWeight,4));
 return g;
}
const dance=`
uniform float clock,bar,hit,light,tide,wave,hasBalls;uniform vec4 catchers[4];
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 dance(vec3 v,float arm,float side,vec4 person){
 float seed=person.w;
 float local=bar-.013*person.z+.063*sin(seed*72.);
 float phase=local*6.283185;
 float raise=smoothstep(.1,.56,sin(clock*.86+seed*83.+side*.94)+seed-.77+.25*light+.45*tide);
 float reach=0.;
 if(hasBalls>.5)for(int i=0;i<4;i++){
  vec4 h=catchers[i];
  vec2 delta=h.xy-person.xz;
  reach=max(reach,h.z*(1.-smoothstep(h.w*h.w,12.,dot(delta,delta))));
 }
 raise=max(raise,reach);
 v.y+=reach*.18;
 if(arm>.001){
  vec3 p=v-vec3(.19*side,1.42,0);
  p.xy=turn(-side*(.11+raise*(2.68+.27*sin(phase*.5+seed*43.))))*p.xy;
  p.yz=turn(.26*sin(seed*74.)+.33)*p.yz;
  v=mix(v,p+vec3(.19*side,1.42,0),arm);
 }
 float jump=max(.0,sin(phase))*max(0.,seed*.51-.19)*light;
 v.x+=.128*sin(phase*.25+seed*72.)*smoothstep(.68,1.82,v.y);
 v.y+=jump+.053*cos(phase)*smoothstep(.51,1.69,v.y);
 v.xz=turn(.34*sin(seed*174.)+.005*person.x)*v.xz;
 v.x*=.82+fract(seed*37.)*.32;
 return v*(.91+.19*fract(seed*27.))+person.xyz;
}`;
export function audience(scene,u){
 const r=rng(58),wrists=[],placements=[[],[],[]];
 for(let j=0;j<78;j++)for(let i=-45;i<=45;i++){
  const x=i*1.01+(r()-.5)*.45,z=10+j*.96+(r()-.5)*.44;
  if(Math.abs(Math.abs(x)-17.1)<.97||r()<.10||Math.abs(x)>37&&z<22)continue;
  const off=[x,0,z,r()];placements[j%3].push(...off);wrists.push(...off);
 }
 const mat=shader(u,`
 attribute vec4 joints,weights,person;varying vec3 n;varying float seed;varying vec3 w;
 ${dance}
 void main(){
  float arm=dot(step(vec4(8.5),joints),weights);
  w=dance(position,arm,sign(position.x),person);
  n=normal;seed=person.w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,`
 varying vec3 n,w;varying float seed;uniform vec3 A,B,C;uniform float light,bar,clock,tide,hasBalls;uniform vec4 catchers[4];
 void main(){
  vec3 dir=normalize(vec3(-w.x,10.,-w.z));
  float rim=pow(max(.0,1.-abs(dot(normalize(n),normalize(cameraPosition-w)))),3.);
  vec3 color=mix(A,B,fract(seed*21.));
  float pulse=.5+.5*sin(w.x*.26+bar*.49+.29*w.z);
  vec3 c=vec3(.0012,.0014,.0027)+color*(.012*pulse*seed+.065*max(.0,dot(n,dir))+.126*rim)*light;
  c+=C*tide*rim*.39;
  if(hasBalls>.5)for(int i=0;i<4;i++){
   vec4 h=catchers[i];vec2 d=w.xz-h.xy;
   float lamp=exp(-dot(d,d)*.039)*(.35+.65*h.z);
   c+=(vec3(.79,.88,1.)+color)*(.22*rim+.082*max(0.,n.y))*lamp;
  }
  gl_FragColor=vec4(c,1.);
 }`);
 for(const [j,data] of placements.entries()){
  const fig=humanFigure({build:[1,.94,1.05][j],clothing:['trousers','skirt','coat'][j],hat:j===2});
  const g=body(fig,.070);
  g.setAttribute('person',new T.InstancedBufferAttribute(new Float32Array(data),4));g.instanceCount=data.length/4;
  const crowd=new T.Mesh(g,mat);crowd.frustumCulled=false;scene.add(crowd);
 }
 const g=new T.BufferGeometry();g.setAttribute('person',new T.BufferAttribute(new Float32Array(wrists),4));
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*wrists.length/4),3));
 const lights=new T.Points(g,shader(u,`
 attribute vec4 person;uniform vec3 A,B,C;uniform float pixels;varying vec3 color;
 ${dance}
 void main(){
  float s=person.w>.5?1.:-1.;
  vec3 p=dance(vec3(s*.23,.87,.012),1.,s,person);
  vec4 v=viewMatrix*vec4(p,1.);
  float w=exp(-abs(length(p.xz)-wave)*.29);
  float k=.5+.5*sin(person.z*.29+bar*.28+person.x*.12);
  color=mix(mix(A,B,k),C,w)*(.27+1.8*k*k+7.*w)*(light+tide*(.5+2.8*w));
  if(hasBalls>.5)for(int i=0;i<4;i++){
   vec4 h=catchers[i];vec2 d=p.xz-h.xy;
   color+=mix(C,vec3(1.),.41)*h.z*exp(-.07*dot(d,d))*6.;
  }
  gl_Position=projectionMatrix*v;gl_PointSize=clamp((.10+.12*w+.13*tide)*pixels/max(-v.z,.1),1.4,15.);
 }`,`
 varying vec3 color;void main(){gl_FragColor=vec4(color*exp(-12.*dot(gl_PointCoord-.5,gl_PointCoord-.5)),1.);}`,
 {blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
 lights.frustumCulled=false;scene.add(lights);
}
export function headliner(scene,u){
 const dj=group(scene,0,5.16,3.91),fig=humanFigure({height:1.78,build:1.04});
 const g=body(fig,.012,false),bones=fig.bones.map(()=>new T.Matrix4());
 const material=shader({...u,bones:{value:bones}},`
 attribute vec4 joints,weights;uniform mat4 bones[13];varying vec3 n,p;
 void main(){
  mat4 m=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;
  p=(m*vec4(position,1.)).xyz;n=mat3(m)*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,`
 varying vec3 n,p;uniform vec3 A,B;uniform float light;
 void main(){
  vec3 c=vec3(.012,.013,.02);
  float rim=pow(1.-abs(normalize(n).z),2.);
  c+=light*(A*rim*.41+B*max(0.,n.x)*.13);
  if(p.z>.085&&abs(p.x)<.098&&abs(p.y-1.34)<.048)c+=A*step(.0,sin(p.x*198.));
  gl_FragColor=vec4(c,1.);
 }`);
 place(dj,g,material,0,0,0);
 const face=group(dj),sph=new T.SphereGeometry(1,30,21),box=new T.BoxGeometry();
 const glass=new T.MeshStandardMaterial({color:0x111527,metalness:.75,roughness:.19});
 const chrome=new T.MeshStandardMaterial({color:0x62677a,metalness:.85,roughness:.31});
 const gold=new T.MeshBasicMaterial({color:0xff8550}),teal=new T.MeshBasicMaterial({color:0x52f7fc});
 place(face,sph,glass,0,.169,.011,.114,.144,.126);
 for(const s of [-1,1]){
  place(face,sph,chrome,s*.112,.16,0,.034,.056,.047);
  place(face,box,teal,s*.044,.163,.125,.074,.009,.009,.16*s);
  place(face,box,gold,s*.132,.168,0,.01,.048,.019);
 }
 place(face,new T.TorusGeometry(.126,.014,8,30,Math.PI),chrome,0,.185,0);
 const deck=group(scene,0,6.23,4.67);
 for(let j=-1;j<=1;j++){
  place(deck,box,glass,.43*j,.02,0,.42,.054,.51);
  if(j)place(deck,new T.CylinderGeometry(.139,.15,.034,32),chrome,.43*j,.052,-.03);
  for(let k=0;k<10;k++)place(deck,box,k%3?teal:gold,j*.43+(k-4.5)*.036,.057,-.21,.019,.019,.03);
 }
 batch(deck);
 const vec=a=>new T.Vector3(...a),q=new T.Quaternion();
 function pose(i,src,dst){
  const b=fig.bones[i];
  q.setFromUnitVectors(vec(b.tail).sub(vec(b.head)).normalize(),vec(dst).sub(vec(src)).normalize());
  bones[i].makeRotationFromQuaternion(q).setPosition(vec(src).sub(vec(b.head).applyQuaternion(q)));
 }
 return f=>{
  const {beat,t,build,opening,force}=f;
  const lean=.043*sin(beat*1.571),bob=.032*cos(beat*6.283)*(.34+force);
  bones[1].makeTranslation(lean,bob,0);
  face.position.set(lean,1.51+bob,.026);face.rotation.set(.32+.19*sin(beat*3.14)-.42*(opening+build),.49*sin(t*.79),-.11*cos(t*2));
  bones[2].makeTranslation(lean,bob,.019);
  for(const d of [-1,1]){
   const k=d<0?9:11,arm=[lean+d*.199,1.47+bob,0];
   const raise=d<0?build+opening*.65:Math.max(0,Math.sin(t*1.3))**4*.28;
   const dest=[d*(.26+.19*sin(t*2.5+d)+raise*.32),1.145+raise*.93,.50-raise*.34];
   const {knee,end}=solveTwoBone(arm,dest,.304,.32,[d*.63,-.96,-.5]);
   pose(k,arm,knee);pose(k+1,knee,end);
  }
 };
}
