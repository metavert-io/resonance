// Offline score inspection for Codex or show authors. Audio never leaves the host.
import './env.js';
import {inspect} from './decode.js';
import {readFileSync} from 'node:fs';
import {arrange} from '../plugins/festival/director.js';
const [input,edition='0']=process.argv.slice(2);
const score=input&&input!=='-'?inspect(input):JSON.parse(readFileSync('assets/score.json'));
console.log(JSON.stringify({duration:score.duration,bpm:score.bpm,confidence:score.confidence,tone:score.tone,...arrange(score,Number(edition))},null,2));
