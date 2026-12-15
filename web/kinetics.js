import * as T from 'three';
import {rigPose,tau} from '../plugins/festival/rig.js';
import {shader} from './render.js';
const {sin,cos}=Math;
export function canopy(scene,u){
 const m=shader(u,`
 varying vec3 w;
 void main(){vec4 p=instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,`
 uniform float light,bar,hit;uniform vec3 A,B,C;varying vec3 w;
 void main(){
  float q=.5+.5*sin(.31*w.x+.43*w.z+.71*w.y-.5*bar);
  gl_FragColor=vec4(mix(B,mix(A,C,hit),q)*light*(.21+2.73*pow(q,3.)),1.);
 }`);
 const n=27*7,rods=new T.InstancedMesh(new T.CylinderGeometry(.068,.068,1,6),m,n);
 const cable=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,1,4),new T.MeshBasicMaterial({color:0x161728}),n);
 rods.frustumCulled=cable.frustumCulled=false;
 scene.add(rods,cable);const dummy=new T.Object3D();
 function set(mesh,i,x,y,z,h){
  dummy.position.set(x,y,z);dummy.scale.set(1,h,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
 }
 return f=>{
  const id=f.show.id;
  const active=id===2||id===5||id===7;
  rods.visible=cable.visible=active;
  if(!active)return;
  const time=f.t*(f.calm?.16:.48)+f.show.phase;
  for(let i=0;i<n;i++){
   const a=i%27,b=Math.floor(i/27),u=(a-13)/13;
   const {height}=rigPose(a,27,time+b*.53,id%4,5);
   const x=30*u,z=2.3+2.3*b;
   const y=19+height+(1-u*u)*6.5+f.build*4+1.2*sin(tau*u+b*.35-time)+f.opening*3;
   const h=id===2?1.7+1.6*sin(time+u*4+b):.48+.33*cos(time+b);
   set(rods,i,x,y,z,h);set(cable,i,x,(y+47)*.5,z,47-y);
  }
  rods.instanceMatrix.needsUpdate=cable.instanceMatrix.needsUpdate=true;
 };
}
