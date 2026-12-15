import './env.js';
import {inspect} from './decode.js';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import tracks from '../assets/tracks.json' with {type:'json'};
const selected=tracks.filter(t=>!process.argv[2]||process.argv[2]==="--scores"||process.argv[2]===t.id);
if(!selected.length)throw Error('Unknown track ID');
for(const track of selected){
 const input='assets/'+track.title+'.m4a';
 const map=inspect(input,true);
 writeFileSync('assets/'+track.score,JSON.stringify(map));
 console.log(track.title,map.duration,map.bpm,map.confidence);
 if(!process.argv.includes('--scores'))execFileSync('ffmpeg',['-v','error','-y','-i',input,'-map','0:a:0','-c:a','aac','-b:a','226k','-movflags','+faststart','assets/'+track.audio]);
}
