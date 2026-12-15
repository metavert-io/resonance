import {stageText} from '../plugins/festival/hooks.js';
import * as T from 'three';
import {shader} from './render.js';

// Keep a short line together. Otherwise balance the two lines by actual
// ink width and avoid leaving a short connector at the end of the first.
export function wrapPhrase(text,measure){
 const words=text.split(' ');
 if(words.length<3||text.length<=10)return [text];
 let best;
 for(let k=1;k<words.length;k++){
  const pair=[words.slice(0,k).join(' '),words.slice(k).join(' ')];
  const [a,b]=pair.map(measure);
  const penalty=/^(A|THE|MY|YOUR|IN|TO|I|AND|OR|OF|FOR|WE|IS|IT'S|THAT|I'M|I'VE)$/.test(words[k-1])?.35:0;
  const cost=Math.abs(a-b)/(a+b)+penalty;
  if(!best||cost<best.cost)best={pair,cost};
 }
 return best.pair;
}

// Fit the ink rectangle to the physical panel in normalized mesh coordinates.
// Half extents are in units of each panel's half-width and half-height.
// A diamond rotates with its mounting and a triangle is wider below center.
export function lyricBox(stage,aspect){
 const ratio=Math.min(4.15,Math.max(.98,aspect));
 if(stage===6){
  const r=ratio*24/26;
  const y=Math.min(.305,.59/(r+.5));
  return {x:y*r,y,angle:0,center:-.28};
 }
 if(stage===7){
  const y=1.32/(1+ratio);
  return {x:y*ratio,y,angle:Math.PI/4,center:0};
 }
 if([2,4,5].includes(stage)){
  const r=ratio*21/23;
  const y=Math.min(.68,(stage===5 ? .73 : .87)/r);
  return {x:y*r,y,angle:0,center:0};
 }
 const y=.945/Math.hypot(ratio,1);
 return {x:y*ratio,y,angle:0,center:0};
}

// One continuous camera move per passage. Neither the line breaks nor
// seeking within a passage should trigger a fresh camera move.
export function lyricFocus(blocks,time){
 let strength=0;
 for(const block of blocks||[]){
  if(time<block.at-1.6||time>block.end+1.6)continue;
  const first=block.lines.find(line=>line.word);
  if(!first)continue;
  const last=block.lines.findLast(line=>line.word);
  const distance=Math.max(0,first.at-time,time-last.end);
  const t=Math.max(0,1-distance/1.6);
  strength=Math.max(strength,t*t*(3-2*t));
 }
 return strength;
}

// Reuse one small canvas per renderer. Texture uploads only occur on word
// changes and actual ink bounds account for slanted and condensed faces.
export function letterpress(){
 const canvas=document.createElement('canvas'),W=1536,H=384;
 canvas.width=W;canvas.height=H;
 const g=canvas.getContext('2d',{alpha:false});
 const texture=new T.CanvasTexture(canvas);
 texture.minFilter=T.LinearMipmapLinearFilter;
 let last,edges=[];
 function paint(cue){
  if(last===cue)return edges;
  last=cue;
  const {styleId:id,parts}=cue;
  const word=stageText(cue);
  if(!word||parts.join('')!==word){
   g.fillStyle='black';g.fillRect(0,0,W,H);texture.needsUpdate=true;
   return edges=[-1,1];
  }
  if(cue.phrase){
   g.fillStyle='black';g.fillRect(0,0,W,H);
   g.font=(id===6?'italic ':'')+'900 200px "Helvetica Neue","Arial Black",sans-serif';
   g.textBaseline='alphabetic';g.textAlign='left';
   const lines=wrapPhrase(word,s=>g.measureText(s).width);
   const metrics=lines.map(s=>g.measureText(s));
   const widths=metrics.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width);
   const widest=Math.max(...widths);
   const cell=H/lines.length;
   for(const [i,line] of lines.entries()){
    const m=metrics[i],height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    const sx=(W-72)/widest,sy=(cell*.81)/(height||145);
    g.save();
    g.translate((W-widths[i]*sx)/2+(m.actualBoundingBoxLeft||0)*sx,
      (i+.5)*cell+sy*(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    g.scale(sx,sy);g.fillStyle='white';g.fillText(line,0,0);
    g.strokeStyle='white';g.lineWidth=3;g.strokeText(line,0,0);g.restore();
   }
   texture.needsUpdate=true;
   edges=[-1,1];
   edges.aspect=widest/(lines.length*226);
   return edges;
  }
  const font=['900 300px "Arial Black",Impact,sans-serif',
   'italic 900 300px "Helvetica Neue","Arial Black",sans-serif',
   '900 300px Impact,"Arial Black",sans-serif',
   'bold 300px "Times New Roman",serif',
   '900 300px "Arial Black",sans-serif'][id];
  g.font=font;g.textBaseline='alphabetic';g.textAlign='left';
  g.fillStyle='black';g.fillRect(0,0,W,H);
  const m=g.measureText(word);
  const left=m.actualBoundingBoxLeft||0,right=m.actualBoundingBoxRight||m.width;
  const top=m.actualBoundingBoxAscent||220,bottom=m.actualBoundingBoxDescent||0;
  const sx=(W-72)/(left+right),sy=(H-32)/(top+bottom);
  g.save();g.translate(36+sx*left,16+sy*top);g.scale(sx,sy);
  g.fillStyle='white';g.fillText(word,0,0);
  if(id===0||id===4){g.strokeStyle='white';g.lineWidth=5;g.strokeText(word,0,0)}
  g.restore();
  edges=[-1];let prefix='';
  for(const part of parts.slice(0,-1)){
   prefix+=part;
   const x=g.measureText(prefix).width;
   edges.push(2*(36+sx*(left+x))/W-1);
  }
  edges.push(1);texture.needsUpdate=true;
  return edges;
 }
 return {texture,paint};
}

// The points fly in depth then converge on the actual word mask. Projecting
// from the current eye preserves registration during a camera move or seek.
export function letterDust(scene,u){
 const geo=new T.BufferGeometry(),n=32000;
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
 const dust=new T.Points(geo,shader(u,`
  uniform sampler2D words;
  uniform vec3 A,B,C;
  uniform float stageSize,pixels,clock;
  uniform vec4 typeInfo,wordBox;
  varying vec3 tint;
  float pick(float v){return fract(sin(v*19.721)*48126.231);}
  void main(){
   float i=float(gl_VertexID);
   vec2 uv=vec2((mod(i,320.)+pick(i+.7))/320.,(floor(i/320.)+pick(i+.4))/100.);
   float ink=texture2D(words,uv).r;
   vec2 q=uv*2.-1.;
   float r=pick(i+21.),a=6.283185*pick(i+11.);
   float scatter=clamp(1.-min(typeInfo.y,typeInfo.z)+.23*r,0.,1.);
   float f=scatter*scatter;
   vec3 home=vec3(q*wordBox.xy*stageSize+vec2(0.,14.1),-1.5);
   float depth=2.4+14.*f*r;
   vec3 p=mix(home,cameraPosition,depth/max(20.,cameraPosition.z+1.5));
   float angle=a+f*2.9+clock*.25;
   p.xy+=vec2(cos(angle),sin(angle))*(3.+19.*r)*f;
   vec4 v=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(pixels*(.083+.14*r)/max(2.,-v.z),1.,7.);
   tint=mix(mix(A,C,r),vec3(1.,.9,.75),.36)*ink*(.24+f*3.)*smoothstep(.0,.22,min(typeInfo.y,typeInfo.z));
  }`,`
  varying vec3 tint;
  void main(){vec2 d=gl_PointCoord-.5;gl_FragColor=vec4(tint*exp(-dot(d,d)*17.),1.);}`,
  {transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 dust.frustumCulled=false;dust.renderOrder=8;scene.add(dust);
 return enabled=>{dust.visible=enabled};
}
