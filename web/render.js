import * as T from 'three';
export const noise=`
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float cloud(vec2 p){float n=0.,w=.53;for(int i=0;i<5;i++){n+=noise(p)*w;p=mat2(1.64,1.25,-1.25,1.64)*p+3.15;w*=.5;}return n;}
`;
export const uniforms=values=>Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
export function shader(uniforms,vertexShader,fragmentShader,options={}){
 return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options});
}
export function sky(scene,u){
 const globe=new T.Mesh(new T.SphereGeometry(600,42,24),shader(u,`
 varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,`
 varying vec3 ray;uniform float clock,light;uniform vec3 A,B;
 ${noise}
 void main(){
  vec3 d=normalize(ray);
  float h=max(.0,d.y),phi=atan(d.x,-d.z);
  vec2 uv=vec2(phi,h);
  vec2 p=uv*vec2(2.9,5.7)+vec2(clock*.013,0.);
  float n=cloud(p+cloud(p*1.61+clock*.014)*.96);
  vec3 col=mix(vec3(.001,.001,.006),vec3(.016,.018,.052)+B*.053,exp(-4.8*h));
  col+=mix(A,B,n)*(.01+.10*light)*pow(n,3.)*exp(-1.75*h);
  vec2 st=uv*390.;
  col+=vec3(.54,.72,1.)*smoothstep(.50,.05,length(fract(st)-.5))*step(.995,hash(floor(st)))*smoothstep(.48,.18,n);
  for(int k=0;k<3;k++){
   float i=float(k);
   float ridge=cloud(vec2(4.7*phi+i*7.,2.6))*.33+.045-.058*i+noise(vec2(phi*90.,i))*.015;
   if(d.y<ridge)col=vec3(.011,.011,.031)*(1.-.34*i)+B*.025*exp(-i)*light+vec3(.85,.34,.09)*step(.991,hash(floor(vec2(phi,d.y)*430.)))*step(d.y,.052)*step(.0,d.y);
  }
  col+=mix(A,B,n)*.039*light*exp(-10.*abs(d.y-.058))*smoothstep(.7,.0,abs(phi));
  gl_FragColor=vec4(col,1.);
 }`,{side:T.BackSide,depthWrite:false}));
 globe.frustumCulled=false;globe.renderOrder=-100;scene.add(globe);
}
export function engine(canvas){
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.12,900);
 const plane=new T.PlaneGeometry(2,2),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const quad=new T.Mesh(plane);quad.frustumCulled=false;screen.add(quad);
 const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const target=depthBuffer=>new T.WebGLRenderTarget(2,2,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer});
 const full=target(true),levels=Array.from({length:5},()=>target(false));
 const down=shader(uniforms({src:null,px:new T.Vector2(),first:0}),vs,`
 varying vec2 v;uniform sampler2D src;uniform vec2 px;uniform float first;
 void main(){
  vec3 c=texture2D(src,v).rgb*4.;
  c+=texture2D(src,v+px).rgb+texture2D(src,v-px).rgb+texture2D(src,v+vec2(-px.x,px.y)).rgb+texture2D(src,v+vec2(px.x,-px.y)).rgb;
  c*=.125;gl_FragColor=vec4(max(vec3(0),c-vec3(.19*first)),1.);
 }`);
 const out=shader(uniforms({src:full.texture,b0:levels[0].texture,b1:levels[1].texture,b2:levels[2].texture,b3:levels[3].texture,b4:levels[4].texture,exposure:1,visibility:1}),vs,`
 varying vec2 v;uniform sampler2D src,b0,b1,b2,b3,b4;uniform float exposure,visibility;
 ${noise}
 void main(){
  vec3 col=texture2D(src,v).rgb;
  vec3 glow=texture2D(b0,v).rgb*.13+texture2D(b1,v).rgb*.21+texture2D(b2,v).rgb*.32+texture2D(b3,v).rgb*.49+texture2D(b4,v).rgb*.69;
  col=(col+glow)*exposure;col*=1.-.92*dot(v-.5,v-.5);
  col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
  col=pow(max(vec3(0),col),vec3(.46));
  col+=vec3((hash(gl_FragCoord.xy)-.5)*.023);
  gl_FragColor=vec4(col*visibility,1.);
 }`);
 function resize(w,h,dpr=1){
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  renderer.setSize(W,H,false);full.setSize(W,H);
  levels.forEach((q,i)=>q.setSize(Math.max(1,W>>(i+1)),Math.max(1,H>>(i+1))));
  camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 function render(exposure=1,visibility=1){
  renderer.setRenderTarget(full);renderer.render(scene,camera);
  quad.material=down;
  let prev=full;
  for(const q of levels){
   down.uniforms.first.value=prev===full?1:0;
   down.uniforms.src.value=prev.texture;down.uniforms.px.value.set(1.04/prev.width,1.04/prev.height);
   renderer.setRenderTarget(q);renderer.render(screen,ortho);prev=q;
  }
  quad.material=out;out.uniforms.visibility.value=visibility;out.uniforms.exposure.value=exposure;renderer.setRenderTarget(null);renderer.render(screen,ortho);
 }
 return {scene,camera,renderer,render,resize};
}
