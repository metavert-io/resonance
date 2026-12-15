import './env.js';
import * as mod from 'node:module';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
// Some macOS installations have an older Node first on PATH and a newer
// Homebrew Node with synchronous module hooks.
if(!mod.registerHooks){
 const candidate=['/opt/homebrew/bin/node','/usr/local/bin/node'].find(p=>p!==process.execPath&&existsSync(p)&&spawnSync(p,['-e',"process.exit(require('node:module').registerHooks?0:1)"]).status===0);
 if(!candidate)throw Error('Daedala needs Node 22.18 or later.');
 const result=spawnSync(candidate,process.argv.slice(1),{stdio:'inherit'});
 process.exitCode=result.status??1;
}else await import('../vendor/daedala/bin/daedala.js');
