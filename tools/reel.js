import './env.js';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {highlights,clipSeconds} from '../web/reel.js';
import tracks from '../assets/tracks.json' with {type:'json'};
const file=process.argv[2],out='artifacts/Resonance-highlights.mp4';
if(!file)throw Error('Pass the Resonance-reel.h264 file exported by studio.html?reel');
const reel=highlights(tracks.map(t=>({...t,map:JSON.parse(readFileSync('assets/'+t.score))})));
const inputs=[],filters=[],audio=[];
for(const [i,{start,track,move}] of reel.entries()){
 console.log(track.title,move,start.toFixed(3));
 inputs.push('-i','assets/'+track.audio);
 filters.push('['+(i+1)+':a]atrim=start='+start+':duration='+clipSeconds+',asetpts=PTS-STARTPTS,afade=in:d=0.08,afade=out:st='+(clipSeconds-.2)+':d=0.2[a'+i+']');
 audio.push('[a'+i+']');
}
filters.push(audio.join('')+'concat=n='+audio.length+':v=0:a=1[sound]');
execFileSync('ffmpeg',['-v','error','-y','-fflags','+genpts','-r','30','-f','h264','-i',file,...inputs,
 '-filter_complex',filters.join(';'),'-map','0:v','-map','[sound]','-c:v','libx264','-b:v','7000k','-maxrate','11000k','-bufsize','14000k','-preset','fast','-threads','6','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart',out]);
const {streams:[v,a]}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=duration,channels,nb_frames','-of','json',out]));
assert.equal(+v.nb_frames,reel.length*clipSeconds*30);
assert.ok(a.channels===2&&Math.abs(+v.duration-a.duration)<.05);
console.log(out,v.nb_frames,a.duration);
