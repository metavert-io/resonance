import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
export const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
process.env.DAEDALA_HOME=join(root,'.local','daedala');
process.env.DAEDALA_NO_REGISTER='1';
if(process.platform==='darwin'&&process.arch==='x64'){
 const {existsSync}=await import('node:fs');
 const bin=join(root,'node_modules/@esbuild/darwin-arm64/bin/esbuild');
 if(existsSync(bin)&&!existsSync(join(root,'node_modules/@esbuild/darwin-x64/bin/esbuild')))process.env.ESBUILD_BINARY_PATH=bin;
}
