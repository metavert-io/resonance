// Bundle the same player, workers, scores and user-supplied built-ins as the
// desktop release. No server, CDN, account tokens or runtime downloads.
import './env.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const {build}=await import('esbuild');
import {crc32,deflateSync} from 'node:zlib';
const file=path=>readFileSync(path,'utf8');
const bundle=async(entry,define={})=>(await build({entryPoints:[entry],define,bundle:true,write:false,minify:true,target:'safari17',format:'iife'})).outputFiles[0].text;
const icons=JSON.parse(file('assets/icons.json'));
const tracks=JSON.parse(file('assets/tracks.json'));
const data=tracks.map(t=>({id:t.id,title:t.title,map:JSON.parse(file('assets/'+t.score))}));
const audio=tracks.map(t=>readFileSync('assets/'+t.audio).toString('base64'));
const js=await bundle('web/player.js',{RESONANCE_IOS:'true',WORKER:JSON.stringify(await bundle('web/worker.js')),TRACKS:JSON.stringify(data),AUDIO:JSON.stringify(audio)});
const folder='ios/Resources/';
mkdirSync(folder,{recursive:true});
const html=file('web/index.html')
 .replace('<button id="reset"', '<button id="rotateStage">{{ArrowsOut}}<span>Rotate stage</span></button><button id="reset"')
 .replace('<p id="audioInfo"', '<button id="stageHelp">Help &amp; privacy</button><p id="audioInfo"')
 .replace('<p class="byline">MADE WITH DAEDALA</p>', '')
 .replace('<nav>', '<nav><button id="deviceMusic" aria-label="Music library">Music</button>')
 .replace('aria-label="Load track"','aria-label="Open Files"').replace('<span>Load track</span>','<span>Files</span>')
 .replace('<div class="tools">','<div class="tools"><button id="prevSong" aria-label="Previous song"><svg viewBox="0 0 24 24"><path d="M4 5h2v14H4zM19 5 7 12l12 7z"/></svg></button><button id="nextSong" aria-label="Next song"><svg viewBox="0 0 24 24"><path d="M18 5h2v14h-2zM5 5l12 7-12 7z"/></svg></button>')
 .replace(/<p>Open audio.*?<\/p>/,'<p>Music opens your library. Files accepts audio, an album ZIP, or one M3U with its tracks. Use your device volume buttons for Music. Ambient shows follow playback time only.</p>')
 .replaceAll(/\{\{(\w+)\}\}/g,(_,id)=>'<svg aria-hidden="true" viewBox="0 0 256 256">'+icons[id]+'</svg>')
 .replace('/*CSS*/',()=>file('web/style.css')+file('ios/mobile.css'))
 .replace('/*SCRIPT*/',()=>js.replaceAll('</script','<\\/script'));
const notices=['Three','Phosphor','Daedala'].map(n=>n+'\n'+file('assets/'+n+'-LICENSE')).join('\n\n');
writeFileSync(folder+'index.html',html.replace('</html>','')+'\n<!--\n'+notices+'\n-->\n</html>');
// Rasterize the same five slanted bars used by the Resonance wordmark.
const word=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b};
function chunk(key,body=Buffer.alloc(0)){
 const data=Buffer.concat([Buffer.from(key),body]);
 return Buffer.concat([word(body.length),data,word(crc32(data))]);
}
function icon(n){
 const pixels=Buffer.alloc(n*(n*3+1));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const color=[0,0,0];
  for(let a=0;a<4;a++)for(let b=0;b<4;b++){
   const v=(y+(a+.5)/4)/n-.5,u=(x+(b+.5)/4)/n-.5+.17*v;
   const k=Math.round(u/.139);
   const bar=Math.abs(k)<=2&&Math.abs(u-.139*k)<.042&&Math.abs(v)<[.32,.192,.082][Math.abs(k)];
   const f=Math.max(0,1-1.6*Math.hypot(u,v));
   const rgb=bar?[218,255,98]:[5+17*f,7+20*f,16+23*f];
   for(let i=0;i<3;i++)color[i]+=rgb[i]/16;
  }
  pixels.set(color,y*(3*n+1)+1+x*3);
 }
 const header=Buffer.concat([word(n),word(n),Buffer.from([8,2,0,0,0])]);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND')]);
}
const catalog=folder+'Assets.xcassets/',appicon=catalog+'AppIcon.appiconset/';
mkdirSync(appicon,{recursive:true});
const info={author:'xcode',version:1};
writeFileSync(catalog+'Contents.json',JSON.stringify({info},null,2)+'\n');
writeFileSync(appicon+'Contents.json',JSON.stringify({images:[{
 idiom:'universal',platform:'ios',size:'1024x1024',filename:'Resonance.png'
}],info},null,2)+'\n');
writeFileSync(appicon+'Resonance.png',icon(1024));
console.log('Bundled',data.length,'performances in',folder+'index.html');
