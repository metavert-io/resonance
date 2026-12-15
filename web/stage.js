import * as T from 'three';
import {canopy} from './kinetics.js';
import {display} from './displays.js';
import {shader} from './render.js';
import {rigPose,tau,travel} from '../plugins/festival/rig.js';
const {sin,cos,PI}=Math;
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),round=new T.CylinderGeometry(1,1,1,12);
const metal=new T.MeshStandardMaterial({color:0x303240,roughness:.43,metalness:.67});
const black=new T.MeshStandardMaterial({color:0x0d0e19,roughness:.73,metalness:.32});
export function place(parent,g,m,x,y,z,w=1,h=1,d=1,rz=0){
 const mesh=new T.Mesh(g,m);parent.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=rz;return mesh;
}
export function group(parent,x=0,y=0,z=0){
 const q=new T.Group();q.position.set(x,y,z);parent.add(q);return q;
}
export function batch(root){
 const q=new Map();
 for(const obj of root.children.slice()){
  if(!obj.isMesh||obj.isInstancedMesh)continue;
  const key=obj.geometry.uuid+obj.material.uuid;
  if(!q.has(key))q.set(key,[]);q.get(key).push(obj);
 }
 for(const arr of q.values()){
  if(arr.length<2)continue;
  const inst=new T.InstancedMesh(arr[0].geometry,arr[0].material,arr.length);
  arr.forEach((m,i)=>{m.updateMatrix();inst.setMatrixAt(i,m.matrix);root.remove(m)});
  root.add(inst);
 }
}
function luminaire(u,mode){
 return shader({...u,mode:{value:mode}},`
 varying vec3 v;
 void main(){
 vec4 p=vec4(position,1.);
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 #endif
 v=(modelMatrix*p).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
 }`,`
 varying vec3 v;uniform vec3 A,B,C;uniform float front,surge,mode,light,bar,hit,tone,clock,shine,morph;
 void main(){
 float q=abs(v.x)*.21+v.y*.32+v.z*.12;
 float scan=pow(.5+.5*cos(q+bar*1.6-tone),7.);
 vec3 col=mode<.5?A:mode<1.5?B:mode<2.5?C:vec3(1.,.83,.64);
 float f=mode>2.5?(.04+3.7*scan+hit*.65):(.34+scan*1.4+.4*hit);
 f+=surge*1.55*exp(-.16*pow(abs(abs(v.x)-front*44.),2.));
 gl_FragColor=vec4(col*((light+shine)*f+.025),1.);
 }`);
}
export function architecture(scene,u){
 const root=group(scene),[a,b,c,w]=[0,1,2,3].map(n=>luminaire(u,n));
 const led=display(u,0),strip=display(u,1),booth=display(u,2);
 const box=(g,m,...p)=>place(g,cube,m,...p);
 const beam=(g,x1,y1,x2,y2,z,thickness=.08,material=metal)=>{
  box(g,material,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),thickness,thickness,Math.atan2(y2-y1,x2-x1));
 };
 function tower(g,x,y,z,h,width){
  const l=x-width/2,r=x+width/2;
  for(const k of [l,r])for(const t of [z,z-.88])box(g,metal,k,y+h/2,t,.14,h,.14);
  for(let j=0;j<h-1;j+=1.25){
   beam(g,l,y+j,r,y+j+1.25,z);beam(g,r,y+j,l,y+j+1.25,z);
   box(g,metal,x,y+j,z,width+.18,.1,.16);
  }
 }
 box(root,new T.MeshBasicMaterial({color:0x070912}),0,-.48,0,470,.96,400);
 const floor=shader(u,`
 varying vec3 w;
 void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,`
 varying vec3 w;uniform vec3 A,B;uniform float light,clock;
 void main(){
  float reflection=pow(.5+.5*cos(abs(w.x)*2.+w.z*.064+clock*.38),5.);
  vec2 p=fract(w.xz*vec2(.75,.4));
  vec3 c=(.005+.065*reflection)*light*mix(A,B,.5+.46*sin(abs(w.x)*.23));
  gl_FragColor=vec4(c*(.22+.78*step(.016,min(p.x,p.y))),1.);
 }`);
 box(root,floor,0,1.2,-1,88,2.4,17);
 const ceiling=canopy(scene,u);
 box(root,black,0,1.42,7.6,86,2.85,1.2);
 for(let i=0;i<3;i++)box(root,[a,b,b][i],0,2.69-i*.37,8.23,83,.061,.08);
 const wings=[],panels=[],towers=[],mounts=[];
 for(const dir of [-1,1]){
  for(let i=0;i<9;i++){
   const x=dir*(13.8+3.16*i),z=1.8-i*.68+.055*i*i;
   const h=11+6*sin(.49*i+.3)+.9*i;
   const g=group(scene,x,3+h*.5,z),y=3+h;g.userData.top=h/2;
   wings.push({g,x,z,h,dir,i});
   tower(root,x,2,z-2.6,h-.2,2.3);
   box(g,black,0,0,-.41,2.91,h,.8);
   place(g,plane,strip,0,0,.02,2.69,h-.24);
   box(g,i%2?b:a,dir*1.399,0,.06,.055,h,.13);
   box(g,a,0,h/2,.03,2.73,.085,.105);
   for(let j=0;j<6;j++)box(g,w,(j-2.5)*.44,h*.5+.32,0,.23,.19,.24);
   batch(g);mounts.push(g);
  }
  // Line arrays, wings and front of house lighting towers
  for(const [x,z,h] of [[11.5,2.6,18],[41,-1,24],[40,22,16],[44,45,19],[46,73,15]]){
   tower(root,dir*x,0,z,h,1.55);box(root,b,dir*x,h*.5,z+.2,.098,h,.18);
   for(let i=0;i<10;i++){
    const d=i*.63,yy=h-1-d,zz=z+.84+.018*d*d;
    box(root,black,dir*x,yy,zz,1.76,.58,1.17).rotation.x=d*.062;
    box(root,metal,dir*x,yy,zz+.6,1.68,.41,.029);
    for(const s of [-1,1])box(root,black,dir*x+s*.61,yy,zz+.63,.31,.34,.04);
   }
   box(root,c,dir*x,h,z,1.85,.16,1.2);
   if(z>10)towers.push([dir*x,h,z]);
  }
  for(let i=0;i<24;i++){
   const x=(i+.5)*1.74;
   box(root,black,x*dir,3,6.86,1.3,.56,.62);
   for(let j=-1;j<=1;j++)box(root,w,(x+.36*j)*dir,3,7.19,.22,.22,.13);
  }
 }
 const portal=group(scene,0,14.1,-.5),backdrop=group(scene,0,14.1,-1.94);
 const wall=place(scene,plane,display(u,5),0,14.55,-3.4,78,24);
 wall.renderOrder=1;
 const base=place(backdrop,plane,display(u,3),0,0,0,23,21);
 const halo=group(scene,0,14.1,-1.0);
 for(let i=0;i<84;i++){
  const t=tau*i/84,k=2.2+2.1*cos(i*3.4);
  box(halo,i%4?b:c,cos(t)*(10+k/2),sin(t)*(10+k/2),-.77,k,.092,.18,t);
 }
 batch(halo);
 const frame=group(backdrop);
 for(const k of [-1,1]){
  box(frame,a,k*11.5,0,.08,.091,21,.18);box(frame,c,0,k*10.5,.08,23,.091,.18);
 }
 const fins=group(backdrop);
 for(let k=-5;k<=5;k++)box(fins,black,k*2.1,0,.23,.48,21,.49);
 const diamond=group(scene,0,15,-1.7);
 for(let j=0;j<3;j++){
  const scale=17.5+j*.84;
  const ring=group(diamond);ring.rotation.z=Math.PI/4;
  if(j===0)place(ring,plane,display(u,3),0,0,0,scale,scale);
  for(const d of [-1,1]){
   box(ring,j===1?b:a,d*scale/2,0,0,.09,scale,.12);
   box(ring,j===1?b:a,0,d*scale/2,0,scale,.09,.12);
  }
 }
 const roof=group(scene,0,0,-1.55);
 place(roof,plane,display(u,4),0,15,0,26,24);
 for(let j=0;j<4;j++)for(const d of [-1,1]){
  beam(roof,d*(12.6+.97*j),3,0,27+1.07*j,.1,.14,j%2?b:a);
 }

 place(portal,plane,led,0,0,-1,20.2,20.2);
 const disc=place(portal,new T.CylinderGeometry(10.17,10.17,.91,128),black,0,0,-1.55);disc.rotation.x=PI/2;
 for(const [r,d,m,z] of [[9.99,.07,a,-.7],[10.21,.13,metal,-.8],[10.47,.051,b,-.2],[11.58,.19,metal,-1],[11.77,.077,a,-1.2]]){
  place(portal,new T.TorusGeometry(r,d,7,168),m,0,0,z);
 }
 const rotary=group(portal);
 for(let i=0;i<180;i++){
  const q=tau*i/180,x=cos(q),y=sin(q);
  box(rotary,i%5?w:c,10.68*x,10.68*y,0,i%5?.23:.66,i%5?.063:.101,.16,q);
  box(rotary,metal,11.17*x,11.17*y,-.56,1.75,.11,.4,q);
 }
 batch(rotary);
 // Twenty-four radial carriages open around the portal.
 for(let i=0;i<24;i++){
  const q=i*tau/24,p=group(portal);p.rotation.z=q;
  const g=group(p,11.72,0,.24);panels.push(g);
  box(g,metal,0,0,0,.88,2.86,.97);
  box(g,black,.05,0,.48,.79,2.65,.08);
  box(g,i%2?a:b,.29,0,.56,.091,2.58,.067);
  for(let j=0;j<5;j++)box(g,w,-.108,(j-2)*.51,.54,.19,.23,.13);
  batch(g);
 }
 for(let i=0;i<5;i++){
  const ww=13+i*1.86;
  box(root,black,0,4.92-.49*i,3.52,ww,.48,5+i*.38);
  box(root,i===0?c:b,0,5.14-.49*i,6.03+i*.19,ww,.046,.07);
 }
 box(root,new T.MeshStandardMaterial({color:0x151321,roughness:.93}),0,5.69,4.9,6.6,1.06,1.65);
 place(root,plane,booth,0,5.69,5.75,6.52,.97);
 for(const k of [-1,1])box(root,a,0,5.69+k*.51,5.77,6.62,.032,.067);
 for(let i=-8;i<=8;i++)box(root,metal,i*4.8,2.53,7.65,.16,.19,1.25);
 batch(root);
 const sun=new T.HemisphereLight(0xa7b9ef,0x392553,1.5);scene.add(sun);
 const rim=new T.DirectionalLight(0xcceafa,2);rim.position.set(3,4,-8);scene.add(rim);
 const key=new T.PointLight(0xffffff,32,13);key.position.set(0,7,7);scene.add(key);
 const wash=new T.PointLight(0xff5522,1400,55);wash.position.set(0,15,6);scene.add(wash);
 return {mounts,towers,update(f){
  const {show,s,t,beat,force,opening,build,surprise}=f;
  const id=show.id;
  ceiling(f);
  const pano=f.screen.id===4&&f.screen.type?Math.max(f.screen.type.wall,f.screen.theme?.gain||0):f.screen.panorama;
  // Lyrics live on the center panel. Leave the open space between the
  // towers empty, including when the panorama pose aligns the wings.
  wall.visible=pano>.002&&!f.screen.hook?.word;
  wall.scale.y=24*Math.min(1,1.3*pano);
  wall.scale.x=78*Math.min(1,.26+1.16*pano);
  portal.visible=[0,1,3].includes(id);halo.visible=id===1||id===3;
  portal.scale.setScalar(id===1?.81:1);
  halo.rotation.z=f.t*.084;
  diamond.visible=id===7;roof.visible=id===6;
  backdrop.visible=[2,4,5].includes(id);
  frame.visible=id!==5;fins.visible=id===4;
  // Retract the industrial set's louvers behind the panel as a passage
  // approaches. The screen stays opaque while the bars travel in depth.
  if(fins.visible)fins.position.z=-.55*f.lyricFocus;
  backdrop.scale.set(id===5?1.18:1,id===2?.76:1,1);
  diamond.children.forEach((ring,k)=>{ring.rotation.z=PI/4+.075*k*sin(f.t*.55+k)});
  const tm=f.calm?t*.28:t*.66+beat*.086;
  const unfold=f.reveal?.effect==='Unfold'?travel(f.age,2.6)-travel(f.age-f.reveal.length+2.5,2.6):0;
  rotary.rotation.z=tm*(show.id%2?-.22:.16);
  panels.forEach((g,i)=>{
   const v=sin(i*PI/3+tm);
   g.position.x=11.72+unfold*(.73+.27*v)+.19*v+.64*opening+.48*surprise*Number(s.cue==='Halo');
   g.rotation.y=.17*v+unfold*.53;g.rotation.x=unfold*.11;
  });
  wings.forEach(({g,x,z,h,dir,i})=>{
   const q=travel(f.t-s.t,1,1.3,2.7);
   const previous=show.sections[Math.max(0,f.sec-1)];
   const pose=rigPose(i,9,tm+show.phase,(show.id+s.move)%4,1);
   const past=rigPose(i,9,tm+show.phase,(show.id+previous.move)%4,1);
   for(const k in pose)pose[k]=past[k]+(pose[k]-past[k])*q;
   const wingHeight=[h,8+i*2.1,12+3*cos(i*.7),9+12*sin((i+1)*.31),i%2?14:21,19-i*1.3,22-i*1.5,10+i*1.6][id];
   const hidden=(id===2||id===4)&&i%3===1;
   g.scale.set(hidden?.1:1,wingHeight/h,1);
   const fold=s.cue==='Fold'?surprise:.0;
   const bend=(show.id%3-1)*.12;
   g.rotation.z=dir*(bend-.095+pose.tilt*.57-.038*unfold+.17*fold);
   g.rotation.y=dir*(-.11+pose.yaw*.68+.28*unfold+.71*build+.70*fold);
   g.position.y=2.9+wingHeight*.5+pose.height*2.8+unfold*.68+surprise*Number(s.cue==='Lift')*2;
   g.rotation.z*=1-.91*pano;g.rotation.y*=1-.83*pano;
   g.position.z=z+.59*cos(i*.41+tm);g.position.x=x+dir*(.26*unfold+Math.max(0,g.rotation.z*dir)*6);
  });
  key.color.copy(u.A.value).lerp(u.C.value,.52);key.intensity=3+3*force;
  wash.color.copy(u.B.value);wash.intensity=830*f.intensity;
 }};
}
