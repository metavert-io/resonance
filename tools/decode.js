import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {analyze,recordingId,arrangementSeed} from '../plugins/festival/music.js';
import {to12k} from '../plugins/festival/resample.js';

import tracks from '../assets/tracks.json' with {type:'json'};

export function inspect(file,house=false){
 const dataBytes=readFileSync(file),id=recordingId(dataBytes);
 // Public audio has its source metadata removed. Preserve the original stage editions.
 const builtin=tracks.find(t=>t.sourceId===id);
 if(!house&&builtin)return JSON.parse(readFileSync(new URL('../assets/'+builtin.score,import.meta.url)));
 const run=(cmd,args)=>execFileSync(cmd,['-v','error','-protocol_whitelist','file,pipe','-i',file,...args],{maxBuffer:512e6});
 const count=Number(run('ffprobe',['-select_streams','a:0','-show_entries','stream=channels','-of','csv=p=0']));
 const mix=count===1?'pan=mono|c0=c0':'pan=mono|c0=0.5*c0+0.5*c1';
 const pcm=run('ffmpeg',['-map','0:a:0','-af',mix,'-ar','48000','-f','f32le','-']);
 const data=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4);
 return {...analyze(to12k(data)),seed:house?(builtin?.showSeed??id):arrangementSeed(dataBytes)};
}
