import {to12k} from '../plugins/festival/resample.js';
import {analyze} from '../plugins/festival/music.js';
onmessage=e=>{try{postMessage(analyze(e.data.mono12??to12k(e.data)))}catch(err){postMessage({error:err.message})}};
