import {worlds,orbital} from './worlds.js';
import * as T from 'three';
import {noise,shader} from './render.js';
// The wing panels sample a shared stage-space texture. Panel rotation leaves
// their assigned strip of the image attached to the physical display.
export function display(u,role){
 return shader({...u,role:{value:role}},`
 varying vec2 v;varying vec3 w;
 void main(){v=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,`
 varying vec2 v;varying vec3 w;
 uniform vec3 A,B,C;uniform float front,surge,clock,light,bass,hit,air,bar,folds,twist,role,face,wing,shine,morph,tone,accent;
 ${noise}
 const float tau=6.2831853;
 mat2 rot(float q){return mat2(cos(q),sin(q),-sin(q),cos(q));}
 float stroke(float x,float w){return 1.-smoothstep(w*.25,w+fwidth(x),abs(x));}
 float grid(float x){return abs(fract(x+.5)-.5);}
 ${worlds}
 ${orbital}
 uniform float themeNotes[16],themePhase,themeStrength;
 uniform vec3 lyricPanel;
 // Each note sets one vertex of a closed star chart. The first statement
 // traces the outline. Its return extends the same shape across the wings.
 vec3 constellation(vec2 p,float echo){
  float a=fract(atan(p.y,p.x)/tau+.5+.045*speed*themePhase);
  float sector=a*16.,f=fract(sector);
  int i=int(floor(sector))%16;
  float n=themeNotes[i],m=themeNotes[(i+1)%16];
  float r=length(p),x=.41+.035*n,y=.41+.035*m;
  float along=mix(x,y,f),h=r-along;
  float node=length(vec2((f-step(.5,f))*.28,r-mix(x,y,step(.5,f))));
  float pulse=exp(-sq((a-themePhase)*11.));
  float edge=stroke(h,.009);
  float halo=.00069/(node*node+.00038);
  float rim=stroke(node-.052,.008)*(.32+pulse);
  float trace=.23+.77*(1.-smoothstep(themePhase,themePhase+.07,a));
  vec3 ink=mix(vec3(.05,.76,1.),vec3(1.,.39,.045),.44+.43*sin(twist+n));
  vec3 core=ink*(halo+rim+edge*.85)*trace*(1.+pulse*1.6);
  if(echo>.001){
   float orbit=abs(h)-.096-.04*sin(tau*(3.*a-themePhase));
   float dust=stroke(grid(sector*4.),.10)*exp(-17.*abs(orbit));
   core+=echo*(ink*.72*stroke(orbit,.006)+mix(C,ice,.72)*dust*.37);
  }
  return core;
 }
 vec3 pattern(vec2 p,float m){
  float r=length(p)+.001,phi=atan(p.y,p.x),t=clock*.42+bar*.19+twist;
  float a=phi*folds,b=sin(t*.49),h=.0,f=.0,g=.0;
  if(m<.5){
   float z=3.6*log(r)-t*1.8+.23*cos(a+t);
   f=stroke(grid(z),.105)+.30*stroke(grid(z*3.0),.065);
   g=pow(.5+.5*cos(a+z*1.7),12.)*1.4;h=sin(z*1.7+a*.37);
  }else if(m<1.5){
   vec2 q=rot(t*.24)*p;
   for(int i=1;i<=5;i++){float j=float(i);q+=.38/j*sin(j*3.1*q.yx+t*vec2(.7,-.6)+j);}
   float d=q.x*2.+q.y+sin(3.*q.y);
   f=pow(abs(sin(d*4.)),12.)+.3*stroke(grid(7.*d),.09);
   g=.62*pow(abs(cos(d*1.64)),6.);h=sin(d*3.);
  }else if(m<2.5){
   float k=cloud(p*3.+vec2(t*.5,-t*.74)),edge=r-.59-.34*(k-.5)-.06*hit;
   f=.012/(abs(edge)+.006)+.68*stroke(grid(9.*edge),.11)*smoothstep(.56,.0,abs(edge));
   g=pow(k,3.)*3.7*smoothstep(.5,.01,abs(edge));h=cos(phi*3.+t);
  }else if(m<3.5){
   float z=log(r)*3.15-t*1.42+.49*cos(a*.5+t*.51);
   float l=phi*folds/tau+.15*z+.3*sin(z*.56+t*.7);
   f=stroke(grid(z),.074)*(.45+.86*pow(cos(l*3.14),2.))+stroke(grid(l),.04);
   g=.32*stroke(grid(l*5.),.087)*step(.4,fract(z))+.8*pow(.5+.5*sin(4.*z+t),6.);
   h=cos(l*2.+z);
  }else if(m<4.5){
   float k=cos(a+t+1.65*sin(r*7.-t));
   float d=(r-.54)*3.+k*.68;
   f=.85*stroke(d,.08)+.6*stroke(grid(d*2.2),.087);
   g=pow(.5+.5*k,5.)*smoothstep(.12,.49,r);h=k;
  }else if(m<5.5){
   float line=p.y*4.+3.*sin(p.x*2.1-t)+.7*cos(6.*p.x+t*1.3)+1.5*sin(t*.85+p.y*2.);
   f=.58*stroke(grid(line*2.),.12)+.87*stroke(grid(line*.4),.068);
   g=pow(.5+.5*cos(line*1.24+t),3.);h=cos(line*.7);
  }else if(m<6.5){
   float d=cloud(p*2.5+clock*.1+cloud(p*5.-clock*.14))*9.+r*2.-t*.44;
   f=stroke(grid(d),.138);g=pow(.5+.5*cos(d*3.14),5.);h=sin(d*1.7);
  }else{
   vec2 q=rot(.24*t)*p;float d=0.;
   for(int i=0;i<4;i++){q=abs(q)-.4;q=rot(.47+t*.1)*q*1.63;d+=.014/(abs(q.y)+.024);}
   f=d;g=.9*stroke(grid(q.x*1.5),.1);h=sin(q.y*6.+t);
  }
  vec3 c=mix(A,B,.5+.5*h);
  return c*(.016+f*f*(.54+.55*bass))+mix(B,C,accent)*g*g*.67+vec3(pow(max(f*g,0.),3.)*.22);
 }
 void main(){
  vec2 local=(v-.5)*2.;
  bool back=role>4.5,bank=role>.5&&role<1.5,desk=role>1.5&&role<2.5;
  if(role>3.5&&!back&&abs(local.x)>.5-.5*local.y)discard;
  if(role<.5&&length(local)>1.)discard;
  // Off-axis projection across the segmented wall. Align all pixels as
  // seen from the actual camera, even as the outer screens fold in depth.
  float dz=cameraPosition.z-w.z;
  float ratio=abs(dz)<.001?1.:(cameraPosition.z+1.5)/dz;
  vec2 xy=cameraPosition.xy+(w.xy-cameraPosition.xy)*clamp(ratio,.5,1.6);
  vec2 p=(xy-vec2(0.,14.1))/stageSize;
  vec2 bankUV=vec2((abs(w.x)-10.)*.086,(w.y-10.)*.095);
  vec3 c=vec3(.0);
  if(desk)c=pattern(vec2(w.x*.13,w.y*.38),wing)*.65;
  else if(lyricPanel.x>.5){
   // Text uses the LCD's own UVs. Perspective and occlusion are entirely
   // determined by the panel mesh, even from the orbit and side cameras.
   if(bank){
    float phase=abs(w.x)*.34-2.2*storyTime;
    float wave=.5+.5*cos(phase);
    float trace=stroke(local.y-.5*sin(phase),.035);
    c=pattern(bankUV,wing)*(.09+.17*wave)+mix(A,C,wave)*trace*(.19+.28*hit);
   }else if(!back){
    vec2 uv=rot(lyricPanel.y)*local;
    uv.y-=lyricPanel.z;
    c=typeMotion(uv);
    c+=mix(A,B,.5+.5*local.x)*(.014+.014*bass)*(1.-.5*length(local));
   }
  }else{
   float id=sceneId;
   if(bank&&panorama<.999){
    vec2 q=vec2((abs(p.x)-2.48)*.74,p.y);
    if(id==4.)q.x=(p.x-sign(p.x)*2.63)*.78;
    vec3 side=sceneColor(q,id);
    float chase=.5+.5*cos(.59*abs(w.x)-2.1*storyTime);
    side*=.28+.47*chase+.17*hit;
    if(id<2.5||id==5.||id>7.5)side+=pattern(bankUV,wing)*.16;
    c=mix(side,sceneColor(p,id),panorama);
   }else c=sceneColor(p,id);
   if(bank&&recall>.001){
    vec2 q=vec2((abs(p.x)-2.55)*.72,p.y);
    if(firstId==4.)q.x=(p.x-sign(p.x)*2.63)*.78*wordBox.x;
    c=mix(c,sceneColor(q,firstId),recall);
   }
   if(themeStrength>.001){
    vec2 uv=p;
    if(bank&&recall>.001)uv=vec2((abs(p.x)-2.53)*.76,p.y);
    vec3 stars=constellation(uv,recall);
    c=c*(1.-themeStrength*(bank?.39:.67))+stars*themeStrength*1.16;
   }
   if(back)c*=panorama*smoothstep(0.,.026,min(v.y,1.-v.y));
   float sweep=length(vec2(p.x,p.y*.48));
   c+=C*1.7*stroke(sweep-passage*1.05,.073)*step(.0,passage)*smoothstep(4.,2.6,passage);
   float ring=stroke(length(p)-(.19+.45*stillness),.014);
   vec3 rest=bank||back?vec3(.0):vec3(1.7)*ring;
   if(id==6.){
    float curve=p.y+.2+.042*p.x*p.x;
    rest=mix(gold,ice,stillness)*glow(curve,.012)*exp(-abs(curve)*5.);
   }else if(id==3.||id==4.){
    float line=stroke(p.y,.019)*(1.-smoothstep(.75,1.,abs(p.x)));
    rest=vec3(1.,.03,.009)*(line+stroke(abs(p.x)-.05,.017)*step(abs(p.y),.16));
   }else if(id==1.)rest=ice*stroke(abs(p.x)+abs(p.y)-.68,.016);
   c=mix(c,rest,stillness);
  }
  float mask=clamp(1.-fwidth(v.y)*290.,0.,1.);
  c*=1.-.36*mask*step(.39,abs(fract(v.y*480.)-.5));
  float power=mix(light+shine,.68+.16*bass+.07*hit,screenFocus*.81);
  gl_FragColor=vec4(max(c,vec3(0.))*power*screenGain,1.);
 }` ,{side:T.DoubleSide});
}
