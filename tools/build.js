import './env.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const {build}=await import('esbuild');
const file=f=>readFileSync(f,'utf8');
const compile=async(entry,define={})=>(await build({entryPoints:[entry],define,write:false,bundle:true,minify:true,format:'iife',target:'es2022',legalComments:'inline'})).outputFiles[0].text;
const icons=JSON.parse(file('assets/icons.json'));
const worker=await compile('web/worker.js');
const tracks=JSON.parse(file('assets/tracks.json'));
const scores=tracks.map(t=>({id:t.id,title:t.title,map:JSON.parse(file('assets/'+t.score))}));
const audio=tracks.map(t=>readFileSync('assets/'+t.audio).toString('base64'));
const js=await compile('web/player.js',{RESONANCE_IOS:'false',WORKER:JSON.stringify(worker),TRACKS:JSON.stringify(scores),AUDIO:JSON.stringify(audio)});
const html=file('web/index.html').replaceAll(/\{\{(\w+)\}\}/g,(_,id)=>'<svg aria-hidden="true" viewBox="0 0 256 256">'+icons[id]+'</svg>').replace('/*CSS*/',()=>file('web/style.css')).replace('/*SCRIPT*/',()=>js.replaceAll('</script','<\\/script'));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',html);
console.log('Resonance',html.length,'bytes');
const studio=await compile('web/studio.js',{TRACKS:JSON.stringify(scores)});
writeFileSync('dist/studio.html','<!doctype html><meta charset="utf-8"><title>Resonance studio</title><style>body{color:white;font:16px system-ui;background:#0a0a12}button{padding:10px;margin:6px}#film{width:14vw;position:absolute;right:12px;top:7px}#contact{width:min(90vw,1440px)}</style><h1>Resonance studio</h1><select id="track" aria-label="Built-in track"></select><p id="status">Rendering</p><button id="save">Save contact sheet</button><button id="encode">Encode preview</button><canvas id="film"></canvas><br><canvas id="contact" width="1440" height="1080"></canvas><script>'+studio.replaceAll('</script','<\\/script')+'</script>');
// Keep license texts with each standalone copy, even after extraction.
for(const path of ['dist/index.html','dist/studio.html']){
 const notices=['Three','Phosphor','Daedala'].map(n=>n+'\n'+file('assets/'+n+'-LICENSE')).join('\n\n');
 writeFileSync(path,file(path).replace('</html>','')+'\n<!--\n'+notices+'\n-->\n</html>');
}

// Keep the inspectable show plans in lockstep with the standalone build.
const {arrange}=await import('../plugins/festival/director.js');
mkdirSync('artifacts',{recursive:true});
for(const {id,map} of scores){
 const {duration,bpm,confidence,tone}=map;
 const name=id==='rising'?'score':id+'-plan';
 writeFileSync('artifacts/'+name+'.json',JSON.stringify({duration,bpm,confidence,tone,...arrange(map)},null,2)+'\n');
}
