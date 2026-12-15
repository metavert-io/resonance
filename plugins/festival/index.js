import {findThemes} from './memory.js';
import {ending} from './finale.js';
import {projectPanel} from './screens.js';
import {Geometry,definePlugin} from 'daedala';
import {analyze} from './music.js';
import {arrange} from './director.js';
import {rigPose,laserScan} from './rig.js';
const num=(v,min,max,doc)=>({type:'number',default:v,min,max,doc});
const int=(...args)=>({...num(...args),type:'int'});
const count=int(32,2,1024,'Output point count'),time=num(0,0,86400,'Track time in seconds');
function op(name,summary,settings,solve,example){
 return {name,summary,version:1,category:'simulate',settings,inputs:{min:0,max:0},writes:['P','detail.'+name],example,
 cook(ctx,_,s){
  try{const [positions,report]=solve(s),geo=Geometry.fromPositions(Float32Array.from(positions.flat()));geo.detail[name]=report;return geo}
  catch(e){ctx.fail('festival_input',e.message,{hint:'Check the input sample rate, point count and music map.'})}
 }};
}
export default definePlugin({name:'festival',description:'Audio analysis, show direction and stage motion',version:'1.1.0',requires:{daedala:'>=0.1.1'},
 solvers:{hooks:'./hooks.js',typography:'./typography.js',music:'./music.js',director:'./director.js',rig:'./rig.js',lighting:'./lighting.js',screens:'./screens.js',encore:'./encore.js',memory:'./memory.js',finale:'./finale.js',resample:'./resample.js'},
 ops:[
  op('musicMap','Estimate local beats and changes from 12 kHz mono PCM. X is seconds.',{samples:{type:'numbers',doc:'12 kHz mono PCM normalized to ±1'}},s=>{
    const map=analyze(s.samples);return [map.beats.map(t=>[t,0,0]),map];
  },"g.musicMap('pulse',{samples:pcm})"),
  op('festivalShow','Select a coherent subset of motifs and one-off reveals for a music map.',{map:{type:'object',doc:'Output detail.musicMap from musicMap or analyze()'},edition:int(0,0,1e6,'Arrangement index')},s=>{
    const plan=arrange(s.map,s.edition);return [plan.sections.map(c=>[c.t,c.face,c.laser]),plan];
  },"g.festivalShow('show',{map:score,edition:1})"),
  op('phraseMatches','Compare 16-beat pitch profiles. XYZ are the original time, return time and similarity.',{map:{type:'object',doc:'Analyzed music map'}},s=>{
   const matches=findThemes(s.map);
   return [matches.map(c=>[c.source,c.at,c.similarity]),{matches,count:matches.length}];
  },"g.phraseMatches('themes',{map:score})"),
  op('showEnding','Find the audible ending. XYZ are fade start, end and fade duration in seconds.',{map:{type:'object',doc:'Analyzed music map'}},s=>{
   const m=s.map,c=ending(m,m.confidence<.21||m.tone.low<.19);
   return [[[c.start,c.end,c.fade]],c];
  },"g.showEnding('finish',{map:score})"),
  op('lightCues','Score musical changes, beam movements, colour shifts and blackouts. X is attack time, Y is strength, Z is blackout duration.',{map:{type:'object',doc:'Analyzed music map'},edition:int(0,0,1e6,'Arrangement index')},s=>{
   const {lighting}=arrange(s.map,s.edition);
   return [lighting.map(c=>[c.at,c.power,c.dark]),{cues:lighting,count:lighting.length}];
  },"g.lightCues('lights',{map:score})"),
  op('screenCues','Plan screen scenes and crowd moments. X is time, Y is scene ID, Z is scene duration.',{map:{type:'object',doc:'Analyzed music map'},edition:int(0,0,1e6,'Arrangement index')},s=>{
   const {screens,crowd}=arrange(s.map,s.edition);
   return [screens.chapters.map(c=>[c.at,c.id,c.end-c.at]),{...screens,crowd}];
  },"g.screenCues('vj',{map:score})"),
  op('panelProjection','Project XYZ panel samples through the viewing eye onto a common Z plane.',{
   points:{type:'numbers',doc:'World-space XYZ triples'},eye:{type:'numbers',doc:'XYZ camera position'},depth:num(0,-1000,1000,'Image plane Z')
  },s=>{
   if(s.eye.length!==3||!s.points.length||s.points.length%3)throw Error('Supply XYZ triples and one eye position');
   const pts=Array.from({length:s.points.length/3},(_,k)=>projectPanel(s.points.slice(3*k,3*k+3),s.eye,s.depth));
   return [pts,{count:pts.length}];
  },"g.panelProjection('wall',{points:[1,0,2,2,0,1],eye:[0,0,10]})"),
  op('laserScan','Sample a laser projector path on a plane.',{count,time,pattern:int(0,0,4,'Wave, Lissajous, circle, fan or polygon'),spread:num(1,0,40,'Projection radius')},s=>[Array.from({length:s.count},(_,k)=>[...laserScan(s.pattern,k/(s.count-1),s.time,s.spread),0]),{count:s.count}],"g.laserScan('fan',{pattern:2,count:64})"),
  op('kineticRig','Evaluate a bank of suspended motors. Returns height and panel angles.',{count,time,form:int(0,0,3,'Motion preset'),stroke:num(3,0,20,'Vertical stroke in m')},s=>{
   const poses=Array.from({length:s.count},(_,k)=>rigPose(k,s.count,s.time,s.form,s.stroke));return [poses.map((p,i)=>[i,p.height,0]),{poses}];
  },"g.kineticRig('loom',{count:64,time:12})")
 ],checks:['./checks']});
