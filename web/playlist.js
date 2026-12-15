// Only match entries already selected by the user. Never dereference a
// playlist URL, machine path or parent directory. Ambiguous names are skipped.
export function orderPlaylist(text,entries){
 const byName=new Map();
 function key(path){
  let name=path.trim().split(/[\\/]/).at(-1);
  try{name=decodeURIComponent(name)}catch{}
  return name.normalize('NFC').toLowerCase();
 }
 for(const entry of entries){
  const name=key(entry.filename);
  byName.set(name,byName.has(name)?null:entry);
 }
 const queue=[];
 for(const line of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)){
  const path=line.trim();
  if(!path||path.startsWith('#')||/^[a-z][a-z\d+.-]*:\/\//i.test(path)&&!/^file:/i.test(path))continue;
  const entry=byName.get(key(path));
  if(entry)queue.push({...entry,index:queue.length+1});
  if(queue.length===1000)break;
 }
 if(!queue.length)throw Error('No matching files');
 return queue;
}
