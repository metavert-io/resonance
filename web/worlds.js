export const worlds=`
uniform float sceneId,panorama,recall,firstId,stillness,screenGain,sceneAge,storyTime,chapter,screenFocus,speed,stageSize,passage;
uniform float melody[8];
uniform sampler2D words;
const vec3 ice=vec3(.58,.9,1.0),gold=vec3(1.,.43,.08);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float glow(float x,float w){return w/(abs(x)+w);}
vec3 stars(vec2 p,float z){
 vec2 g=p*z,i=floor(g),f=fract(g)-.5;
 float h=hash(i+17.),s=hash(i);
 f+=.62*(vec2(s,hash(-i-5.))-.5);
 return mix(ice,vec3(1.,.61,.31),s)*step(.88,h)*exp(-dot(f,f)*126.)*(.5+1.5*s);
}
// Each column is the cut surface of a prism. Its tip and facet sequence
// are set by the last eight notes in the music map.
vec3 lattice(vec2 p){
 vec3 col=vec3(.003,.007,.026)+stars(p+storyTime*.002,31.);
 for(int j=0;j<3;j++){
  float a=float(j);
  vec2 q=rot(.32*sin(storyTime*.22+a)+.73*a-.55)*p;
  float width=3.+chapter*3.+a*1.6;
  float id=floor(q.x*width+.5);
  float x=fract(q.x*width+.5)-.5;
  float pitch=melody[int(mod(abs(id)+a,8.))];
  float h=hash(vec2(id,a));
  float tip=.1+.9*h+.36*pitch-.32*a-.51*(1.-chapter)+.09*sin(2.*storyTime+h*10.);
  float y=(q.y+1.05)/(tip+1.);
  float edge=.5-abs(x)-max(0.,y-.8)*2.5;
  float facet=.14+.24*cos(h*9.+a);
  float reflection=abs(x-facet+.22*y);
  float light=sat(.3-h*.29+.47*step(x,facet-.22*y)+.1*cos(h*8.+y*7.));
  vec3 glass=mix(B,A,.28+.72*h)*light*(.09+.77*pow(sat(y),4.));
  glass+=mix(A,ice,h)*(.65*glow(min(abs(x+.44),reflection),.008)+.75*glow(edge,.015));
  glass+=ice*stroke(1.-y-.4*abs(x),.012)*1.8;
  glass+=mix(A,C,pitch)*exp(-sq((y-fract(.21*storyTime+h))/.045))*(.12+.43*hit);
  col=mix(col,glass,smoothstep(-.018,.01,edge)*smoothstep(0.,.42,y)*(.82-.1*a));
 }
 return col*(.72+.32*bass);
}
// Look through successive octagonal ribs. Inverse projection makes the
// near ribs pass the edges of the display faster than the distant ones.
vec3 cathedral(vec2 p){
 float t=storyTime;
 vec2 eye=cameraPosition.xy-vec2(0,14.);
 vec2 d=p-.005*eye;
 float r=length(d),a=atan(d.y,d.x)+.125*t,sector=tau/8.;
 float x=mod(a+sector*.5,sector)-sector*.5;
 float z=1./max(.026,r*cos(x));
 float s=tan(x)*1.205;
 vec3 c=mix(B,A,.5+.5*sin(a*4.+t))*.033;
 float travel=z*1.64+t*1.36;
 float rib=grid(travel);
 float joint=grid(s*6.);
 float panel=hash(vec2(floor(6.*s),floor(travel)));
 float guide=abs(abs(s)-.37);
 c+=mix(B,A,panel)*(.28*stroke(joint,.025)+.5*stroke(rib,.08)+.21*pow(panel,3.));
 c+=mix(ice,C,.3)*(.96*stroke(guide,.009)+1.25*stroke(abs(rib-.1),.021));
 c+=A*2.6*stroke(rib,.036)*step(.38,panel);
 c+=vec3(1.,.82,.52)*glow(guide,.005);
 c*=.35+.65*smoothstep(.04,.53,r);
 c+=ice*1.2*exp(-r*12.)+A*4.*exp(-r*41.);
 return c*.47;
}
vec3 galaxy(vec2 p){
 vec2 q=rot(.25*sin(.1*storyTime)-.28)*p;
 q.y*=1.54;
 float r=length(q),angle=atan(q.y,q.x);
 float phi=angle*3.+log(.085+r)*5.8-storyTime*.6;
 float band=pow(.5+.5*cos(phi+cloud(q*3.)*1.6),2.);
 vec3 c=mix(B,A,band)*(.012+.81*band)*cloud(q*5.+storyTime*.13)*exp(-.63*r);
 c+=mix(B,C,.41)*pow(band,6.)*.22*exp(-.65*r);
 c+=stars(rot(.026*storyTime)*p,28.)*.67;
 c+=stars(rot(-.04*storyTime)*q,82.)*(.31+2.6*band)*exp(-.46*r);
 c+=ice*.042/(r+.023)+mix(C,ice,.56)*exp(-abs(q.y)*71.-abs(q.x)*2.);
 return c;
}
// Machined vanes and alternating fields of fine radial teeth.
vec3 shutter(vec2 p){
 float t=storyTime,r=length(p),a=atan(p.y,p.x);
 float k=mod(a+.74*t,tau/12.);
 float radius=.18+.08*(.5+.5*sin(t))+.084*hit;
 float cut=r*cos(k-1.)-radius;
 float ring=grid(5.5*r+.2*hit);
 float slat=grid((a-.47*t)*48./tau);
 float ink=.06+.76*pow(k*12./tau,2.);
 float blade=step(.0,cut)*step(r,.72)*(.10+ink*.78);
 float gear=smoothstep(.73,.74,r)*(.08+.77*step(.21,slat)*step(r,.87)+.40*stroke(ring,.05));
 vec3 c=vec3(1.,.98,.93)*(blade+gear+stroke(cut,.012)*1.6+stroke(r-.74,.016));
 c+=vec3(1.,.014,.005)*(.32*glow(r-radius,.022)+1.7*stroke(r-.9,.035)+step(r,.07+hit*.11));
 c+=A*pow(.5+.5*cos(5.*a+t),26.)*stroke(r-.57,.03)*air;
 return c;
}
uniform vec4 typeInfo,wordBox;
uniform vec2 strike;
float glyph(vec2 q){
 vec2 v=clamp(q*.5+.5,vec2(0.),vec2(1.));
 return texture2D(words,v).r*step(max(abs(q.x),abs(q.y)),.998);
}
float outline(vec2 q){
 vec2 w=vec2(.006,.019);
 return max(abs(glyph(q+vec2(w.x,0.))-glyph(q-vec2(w.x,0.))),
            abs(glyph(q+vec2(0.,w.y))-glyph(q-vec2(0.,w.y))));
}
vec3 typeMotion(vec2 p){
 if(typeInfo.x<0.)return vec3(0.);
 float mode=typeInfo.x,rise=typeInfo.y,fall=typeInfo.z,alpha=min(rise,fall);
 float moving=strike.y;
 vec2 q=p/wordBox.xy;
 vec3 white=mix(vec3(1.),C,.135);
 vec3 dye=mix(A,B,sat(q.x*.5+.5));
 // Phrase masks stay intact. On the repeat, swap the emphasis across
 // two lines, or move a band of colour through the ink with the beat.
 if(mode>4.5){
  float top=smoothstep(-.05,.05,q.y);
  float mark=mode<5.5?top:1.-top;
  float scan=1.-smoothstep(.04,.62,abs(q.x+1.4-2.8*typeInfo.w));
  float strength=mode>6.5?(.28+.5*scan*moving):(.11+.62*mark);
  vec3 accent=mix(dye,C,.3+.22*hit);
  vec3 text=mix(white,accent,strength);
  float mask=glyph(q);
  float shade=glyph(q+vec2(-.006,.025))*(1.-mask);
  return (mask*text*(.9+.12*hit)+shade*accent*.32)*1.08;
 }
 // Hold the full word through the middle of the phrase. Only the
 // beginning and release affect legibility. Calm mode uses one dissolve.
 if(moving<.5)return mix(white,dye,.28)*glyph(q)*smoothstep(0.,1.,alpha)*.89;
 float travel=1.-smoothstep(0.,1.,alpha);
 float bloom=.84+.18*hit;
 vec3 color=vec3(0.);
 if(mode<.5){
  // Tall slabs interlock from above and below and recede into pinstripes.
  float strip=floor(q.x*9.);
  q.y+=mod(strip,2.)<1.?travel*2.4:-travel*2.4;
  float body=glyph(q);
  float sheen=pow(max(0.,1.-abs(q.x+1.3-2.6*typeInfo.w)*2.),4.);
  color=body*mix(dye,white,.06+.32*sheen+.26*sq(q.y))+.45*outline(q)*white;
  color+=.43*dye*glyph(q+vec2(.009,.035))*(1.-body);
 }else if(mode<1.5){
  // Each new group of letters lands on its own measured beat.
  float activePart=step(wordBox.z,q.x)*step(q.x,wordBox.w);
  float tap=smoothstep(.0,1.,strike.x);
  q.y-=activePart*(1.-tap)*.38;
  float before=step(q.x,wordBox.z);
  float lit=before+activePart*tap;
  float line=outline(q);
  color=mix(mix(dye,C,.19),white,activePart*.69+.11)*glyph(q)*lit*(.74+.11*activePart);
  color+=line*mix(dye,white,lit*.28)*(.38+.47*lit);
  color+=activePart*stroke(q.y+1.09,.034)*mix(C,A,strike.x)*1.2;
 }else if(mode<2.5){
  // Cut glass contours step away from a solid central line.
  q.y*=.95;
  float row=clamp(floor((q.y+1.03)/2.06),-2.,2.);
  q.y-=row*2.06;
  q.x+=row*(.08*sin(storyTime)+.6*travel);
  if(abs(row)<.5){
   float body=glyph(q);
   color=body*mix(white,dye,.22+.37*(q.y*.5+.5))+.41*outline(q)*A;
   color+=(1.-body)*glyph(q+vec2(.019,.061))*.7*B;
  }else{
   color=mix(A,C,.5+.5*sin(row*2.+storyTime))*outline(q)*(.9-.19*abs(row));
  }
 }else if(mode<3.5){
  float settle=smoothstep(.2,1.,alpha);
  float gleam=.52+.48*sin(5.*q.x+storyTime*2.);
  color=mix(mix(dye,C,gleam),white,.42)*(.6*glyph(q)+.57*outline(q))*settle;
 }else{
  // A single word surrounded by negative space, once per set.
  if(role>.5&&role<1.5||role>4.5)return vec3(0.);
  color=white*glyph(q)*(.62+.26*smoothstep(0.,.5,typeInfo.w));
 }
 if(fall<1.&&mode<3.5){
  float cell=hash(floor(p*vec2(79.,61.)));
  color*=smoothstep(cell-.09,cell+.09,fall*1.2-.1);
 }
 return color*bloom*smoothstep(0.,.75,alpha);
}
// Analytically differentiated, displaced sphere with high-contrast
// strip softboxes in its reflection and view-dependent fresnel.
vec3 mercury(vec2 p){
 vec2 q=rot(storyTime*.38)*p;
 float t=storyTime*1.9;
 vec2 warp=vec2(sin(4.*q.y+t)+.48*cos(q.x*9.-t),cos(4.*q.x-t)+.45*sin(q.y*7.+t));
 vec2 uv=(q+warp*(.076+.047*bass))/.81;
 float r2=dot(uv,uv),r=sqrt(r2);
 float z=sqrt(max(.0,1.-r2));
 vec3 n=normalize(vec3(uv,z)+.13*sin(vec3(uv.yx*9.,z*6.)+t));
 vec3 ray=reflect(normalize(vec3(.27*p-cameraPosition.xy*.004,-1.)),n);
 float y=ray.y+.26*sin(ray.x*4.+ray.z*2.+t*.7);
 float bands=exp(-sq((y-.44)/.15))+.95*exp(-sq((y+.54)/.052))+.22*exp(-sq((y+.8)/.11));
 float reflectors=smoothstep(.75,.81,abs(ray.x))*smoothstep(.82,.3,abs(ray.y));
 vec3 c=vec3(.009,.015,.019)+mix(B,A,sat(.5+y))*(.11+.66*pow(1.-z,3.));
 c+=vec3(1.,.94,.87)*(bands+reflectors)*1.36;
 c+=C*.54*exp(-sq((y-.23)/.053));
 c+=mix(A,B,.5+.5*ray.z)*glow(y,.046)*.94;
 c=mix(c,vec3(.004,.006,.01)+A*.15*glow(y,.08),smoothstep(.99,1.005,r));
 return c*.44+ice*glow(1.-r,.005)*.53;
}
// Bioluminescent medusa. Each filament follows a travelling contraction.
vec3 medusa(vec2 p){
 float t=storyTime*.77;
 p.y-=.075*sin(t*2.);
 float u=p.x*(1.+.15*sin(t)),y=p.y;
 vec3 c=vec3(.0015,.008,.014)+stars(p+vec2(0,-.026*t),19.)*.21;
 float arc=sqrt(max(0.,1.-sq(u/.66)));
 float rim=.08+.05*cos(u*16.+t*3.);
 float top=rim+(.50+.08*bass)*arc;
 if(abs(u)<.66){
  float v=(y-rim)/max(.001,top-rim);
  float vein=grid(6.*asin(u/.66)+.55*sin(v*3.+t));
  c+=mix(A,B,sat(v))*(.11+.37*stroke(vein,.085)+.18*noise(p*32.))*step(.0,v)*step(v,1.);
  c+=mix(A,ice,.56)*(glow(y-top,.011)+glow(y-rim,.008));
 }
 for(int i=0;i<13;i++){
  float j=float(i)-6.;
  float f=.088*j+.085*sin(t*2.+j*.32-y*6.)*sat(.17-y)+.024*sin(j*2.+y*18.-t);
  c+=mix(A,C,.5+.45*sin(j))*glow(u-f,.004)*smoothstep(-1.25,-.23,y)*smoothstep(.13,.04,y)*(.7+.4*cos(y*10.+t*5.+j));
 }
 return c;
}
`;

export const orbital=`
vec3 coast(vec2 p){
 float t=storyTime*.28;
 float y=p.y+.31;
 vec2 q=vec2(p.x,y-.24-.085*sin(.37*t)-.19*chapter);
 float r=length(q);
 vec3 sun=vec3(1.,.57,.22);
 float h=sat(y*.78);
 float a=cloud(vec2(.8*p.x+.025*t,4.*y));
 vec3 sky=mix(vec3(.55,.13,.069),vec3(.009,.015,.085),smoothstep(.02,.93,h));
 sky+=mix(vec3(.38,.07,.04),vec3(.05,.008,.12),h)*a;
 sky+=vec3(1.,.32,.065)*.25/(r+.16)+stars(p,28.)*smoothstep(.44,.81,h);
 float arch=.7+.16*sin(p.x*1.2+t*.46)+.16*sin(p.x*2.6-t*.25);
 float veil=exp(-3.5*abs(arch-y))*smoothstep(.28,.65,chapter);
 sky+=vec3(.08,.46,.54)*veil*(.18+.85*noise(vec2(p.x*31.+t,y*.23)))*(.5+.45*air);
 sky+=sun*2.*(1.-smoothstep(.275,.281,r))*(.5+.65*smoothstep(-.21,.08,q.y));
 for(int i=0;i<4;i++){
  float k=float(i);
  float x=p.x*(1.3+.38*k)+7.*k+.02*k*t;
  float peak=(.09+.42*smoothstep(.3,2.2,abs(p.x)))*cloud(vec2(x,19.2+k))*(1.82-.31*k);
  float ridge=peak+.04*noise(vec2(31.*x,2.+k));
  vec3 rock=mix(vec3(.20,.076,.14),vec3(.014,.016,.057),k*.31);
  sky=mix(sky,rock*(.69+.44*noise(vec2(x*18.,y*4.))),1.-smoothstep(ridge-.005,ridge+.005,y));
 }
 if(y<0.){
  float z=1./(.055-y);
  float wave=noise(vec2(p.x*9.,z*20.-t*2.));
  float flare=exp(-abs(p.x)*(3.+9.*wave));
  sky=mix(vec3(.013,.015,.058),vec3(.23,.055,.095),wave*sat(z*.32));
  sky+=sun*flare*(.145+step(.56,wave)*1.6)*sq(sat(z*.56));
  sky+=vec3(.14,.055,.13)*pow(wave,5.);
 }
 return sky*.74;
}
vec3 planet(vec2 p){
 float t=storyTime*.36;
 vec2 a=rot(.22+.026*sin(t))*p;
 float scale=.72+.085*sin(t*.36)+.20*(1.-smoothstep(0.,11.,sceneAge));
 vec2 q=a/scale;
 float r=length(q);
 float rad=length(vec2(q.x,q.y*4.7));
 vec3 c=vec3(.002,.005,.022)+stars(p+.003*t,33.);
 vec2 gas=p*1.03+vec2(.016*t,0.);
 c+=mix(vec3(.015,.13,.21),vec3(.32,.028,.14),sat(.5+.36*p.x))*pow(cloud(gas*1.6),3.);
 vec3 sun=normalize(vec3(-.74,.39,.23));
 if(r<1.){
  vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
  vec2 uv=vec2(atan(n.x,n.z)+.16*t,asin(n.y));
  float clouds=cloud(vec2(1.77,6.)*uv);
  float band=uv.y+.177*clouds;
  float v=noise(vec2(uv.x*1.75,band*29.))*.56+.44*cloud(uv*vec2(4.,31.));
  vec3 albedo=mix(vec3(.012,.044,.16),vec3(.12,.72,.84),smoothstep(.18,.72,v));
  albedo=mix(albedo,vec3(.92,.58,.30),smoothstep(.58,.82,clouds));
  float key=sat(dot(n,sun));
  c=albedo*(key*1.13+.026)+vec3(.001,.003,.018);
  float seams=stroke(grid(uv.x*7.+.33),.013)+stroke(grid(band*5.),.011);
  c+=gold*step(.72,noise(floor(uv*120.)))*seams*(1.-key)*.79;
  c+=vec3(.13,.62,1.)*pow(1.-n.z,3.)*(.21+key*2.);
 }
 c+=vec3(.21,.77,1.)*glow(r-1.,.008)*(.27+.91*sat(.35-q.x));
 if((q.y<0.||r>1.)&&rad>1.26&&rad<3.16){
  float lanes=noise(vec2(rad*47.,1.))*.37+.63*noise(vec2(rad*19.,5.));
  float ring=smoothstep(1.26,1.4,rad)*smoothstep(3.16,2.7,rad)*(.09+.91*step(.08,abs(rad-2.18)));
  c=mix(c,mix(vec3(.18,.05,.09),vec3(1.,.55,.2),lanes)*(.27+lanes),ring*.96);
  c+=gold*(stroke(rad-1.47,.02)+stroke(rad-2.32,.017))*.83;
 }
 vec2 moon=(p-vec2(1.57+.18*sin(t*.35),.43+.08*cos(t)))*7.;
 if(length(moon)<1.)c=vec3(.015,.013,.036)+ice*sat(dot(sun,vec3(moon,sqrt(1.-dot(moon,moon)))))*.68;
 return c;
}
// Wordless answers to a vocal phrase. Each glyph is assembled from
// light and geometric contours. No text texture is sampled on this path.
vec3 motifLight(vec2 p,float id){
 float age=sceneAge*speed,slow=.31*age;
 vec2 v=p;
 float lane=clamp(floor((v.x+2.55*.5)/2.55),-1.,1.);
 v.x-=lane*2.55;
 v*=1.13+.09*abs(lane);
 float r=length(v),a=atan(v.y,v.x);
 float t=slow+lane*.41,h=.0,b=.0;
 if(id<9.5){
  // A luminous iris opens into concentric petals.
  float petal=.53+.17*cos(6.*a+sin(t)*2.7)+.04*hit;
  h=stroke(r-petal,.032)+.74*stroke(r-.73*petal,.019);
  b=.008/(.013+abs(r-petal))+stroke(r-.87,.01)*step(.38,fract(a*7.64));
 }else if(id<10.5){
  // A rising stack of cut crystal lozenges.
  v=rot(.23*sin(3.*t))*v;
  float d=abs(v.x)+abs(v.y);
  h=stroke(d-.81,.023)+stroke(d-.43-.05*bass,.04);
  b=stroke(grid(d*6.-2.*t),.071)*smoothstep(1.,.15,d);
 }else{
  // Three traveling neon strands follow the high percussion.
  for(int i=0;i<3;i++){
   float k=float(i),y=v.y-(.17+.16*air)*sin(4.*v.x+k*1.6-6.*t);
   h+=stroke(y,.015+.007*k);b+=.012/(.018+abs(y));
  }
  h*=1.-smoothstep(.57,1.3,abs(v.x));
 }
 vec3 ink=mix(A,C,.5+.5*cos(a+2.*t));
 return (h*mix(ink,vec3(1.),.31)+b*mix(B,ink,.3))*(1.25+.27*hit);
}
vec3 sceneColor(vec2 p,float id){
 if(id>8.5)return motifLight(p,id);
 if(id<.5)return lattice(p);
 if(id<1.5)return cathedral(p);
 if(id<2.5)return galaxy(p);
 if(id<3.5)return shutter(p);
 if(id<4.5)return typeMotion(p);
 if(id<5.5)return mercury(p);
 if(id<6.5)return coast(p);
 if(id<7.5)return planet(p);
 return medusa(p);
}
`;
