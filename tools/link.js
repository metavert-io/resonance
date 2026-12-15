import {symlinkSync,existsSync,mkdirSync} from 'node:fs';
mkdirSync('node_modules',{recursive:true});
if(!existsSync('node_modules/daedala')) symlinkSync('../vendor/daedala','node_modules/daedala','dir')
