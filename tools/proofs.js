import './env.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {arrange} from '../plugins/festival/director.js';
import tracks from '../assets/tracks.json' with {type:'json'};
const images=JSON.parse(readFileSync(process.argv[2]));
const names=[];
mkdirSync('artifacts/stills',{recursive:true});
for(const t of tracks){
 const map=JSON.parse(readFileSync('assets/'+t.score));
 const prefix=t.id==='rising'?'':t.id+'-';
 for(const k of ['looks','cues','screens'])names.push(prefix+k);
 const extras=arrange(map).screens.reprise?['theme','return']:[];
 for(const k of ['stage','wide',...extras])names.push('stills/'+t.id+'-'+k);
}
names.push('stills/typography');
if(names.length!==images.length)throw Error('Capture does not match this version');
const frames=images.map(v=>{
 if(!v.startsWith('data:image/jpeg;base64,'))throw Error('Expected a JPEG still');
 const data=Buffer.from(v.split(',')[1],'base64');
 if(data.length<5000||data.readUInt16BE(0)!==0xffd8)throw Error('Invalid still');
 return data;
});
frames.forEach((data,i)=>writeFileSync('artifacts/'+names[i]+'.jpg',data));
console.log('Wrote',frames.length,'stills');
