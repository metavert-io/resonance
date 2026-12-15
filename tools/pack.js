import './env.js';
import {iosFiles} from './ios-files.js';
import {execFileSync} from 'node:child_process';
import {renameSync,rmSync,mkdirSync} from 'node:fs';
import tracks from '../assets/tracks.json' with {type:'json'};
// Include only the built-in media, project sources and curated proofs.
const art=['ios/landscape.png','ios/portrait.png','ios/What-to-Test.txt','score.json','neuro-plan.json','patient-plan.json',
 ...['','neuro-','patient-'].flatMap(p=>['looks','cues','screens'].map(k=>p+k+'.jpg'))];
const media=['tracks.json','icons.json','Three-LICENSE','Daedala-LICENSE','Phosphor-LICENSE',
 ...tracks.flatMap(t=>[t.title+'.m4a',t.audio,t.score])];
const out='.local/Resonance-next.zip';
mkdirSync('.local',{recursive:true});
rmSync(out,{force:true});
execFileSync('zip',['-q','-r','-X',out,'.gitignore','README.md','SHOWCASE.md','DAEDALA.md',
 'daedala.json','package.json','package-lock.json','dist/index.html','dist/studio.html',
 'media','plugins','tools','web','vendor','tests','artifacts/stills',...iosFiles,
 ...media.map(s=>'assets/'+s),...art.map(s=>'artifacts/'+s),'-x','*/.DS_Store']);
execFileSync('unzip',['-tq',out],{stdio:'inherit'});
renameSync(out,'Resonance.zip');
