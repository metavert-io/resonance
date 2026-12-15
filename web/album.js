import {orderPlaylist} from './playlist.js';
// A local ZIP is a virtual folder. Read only the central directory, the
// selected audio and optional LRCs. No paths are extracted to disk.
const decoder=new TextDecoder('utf-8',{fatal:true});
const audio=/\.(mp3|m4a|wav|flac|aac|ogg|oga|opus|aiff?|caf)$/i;
const leaf=name=>name.split(/[\\/]/).pop();
const fail=()=>{throw Error('Unsupported local archive')};
const view=async blob=>new DataView(await blob.arrayBuffer());
const crc=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;
 return v>>>0;
});
async function entry(zip,start,size,packed,method,check,limit){
 if(size>limit||packed>limit||start+30>zip.size)fail();
 const h=await view(zip.slice(start,start+30));
 if(h.getUint32(0,true)!==0x04034b50||h.getUint16(8,true)!==method)fail();
 const offset=start+30+h.getUint16(26,true)+h.getUint16(28,true);
 if(offset+packed>zip.size)fail();
 const slice=zip.slice(offset,offset+packed);
 let stream=slice.stream();
 if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
 else if(method!==0)fail();
 const reader=stream.getReader(),chunks=[];
 let total=0,hash=0xffffffff;
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  total+=value.length;
  if(total>size){await reader.cancel();fail()}
  for(let i=0;i<value.length;i++)hash=(hash>>>8)^crc[(hash^value[i])&255];
  chunks.push(value);
 }
 if(total!==size||((hash^0xffffffff)>>>0)!==check)fail();
 return new Blob(chunks);
}

async function directory(zip){
 const tail=await view(zip.slice(Math.max(0,zip.size-65557)));
 let i=tail.byteLength-22;
 while(i>=0&&(tail.getUint32(i,true)!==0x06054b50||i+22+tail.getUint16(i+20,true)!==tail.byteLength))i--;
 if(i<0||tail.getUint32(i+4,true)!==0)fail();
 const count=tail.getUint16(i+10,true),length=tail.getUint32(i+12,true),off=tail.getUint32(i+16,true);
 if(count>800||length>2**21||off+length>zip.size)fail();
 const d=await view(zip.slice(off,off+length)),entries=[];
 for(let k=0,j=0;k<count;k++){
  if(j+46>length||d.getUint32(j,true)!==0x02014b50)fail();
  const method=d.getUint16(j+10,true),sum=d.getUint32(j+16,true),packed=d.getUint32(j+20,true);
  const size=d.getUint32(j+24,true),n=d.getUint16(j+28,true),start=d.getUint32(j+42,true);
  const end=j+46+n+d.getUint16(j+30,true)+d.getUint16(j+32,true);
  if(end>length||n>4096)fail();
  const path=decoder.decode(new Uint8Array(d.buffer,j+46,n)),name=leaf(path);
  if(name&&!name.startsWith('.')&&!path.includes('__MACOSX')&&!(d.getUint16(j+8,true)&1))
   entries.push({name,size,read:limit=>entry(zip,start,size,packed,method,sum,limit)});
  j=end;
 }
 return entries;
}
export function fileInfo(name){
 const stem=leaf(name).replace(/\.[^.]*$/,'');
 const item=stem.split(/\s+-\s+(?=\d{1,3}\b)/).at(-1);
 const number=item.match(/^(\d{1,3})[ ._-]+/);
 const title=item.slice(number?.[0].length||0).split(/\s*[[(]/)[0].trim();
 return {number:number?.[1],title,key:title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')};
}

export async function localEntries(files,usePlaylist=false){
 let sources=Array.from(files,f=>({name:f.name,size:f.size,media:f.type?.startsWith('audio/')&&!/\.(m3u8?|lrc)$/i.test(f.name),read:async limit=>{if(f.size>limit)fail();return f}}));
 if(sources.length===1&&/\.zip$/i.test(sources[0].name))sources=await directory(files[0]);
 const extra=sources.filter(e=>/(^|[ _.-])(lrc|lyrics).*\.zip(\.txt)?$/i.test(e.name));
 for(const e of extra.slice(0,2)){
  // Damaged optional lyrics must not stop an otherwise playable album.
  const list=await e.read(3*1024*1024).then(directory).catch(()=>[]);
  sources.push(...list.filter(x=>/\.lrc$/i.test(x.name)));
 }
 const songs=sources.filter(x=>x.media||audio.test(x.name)),texts=sources.filter(x=>/\.lrc$/i.test(x.name));
 // Album downloads sometimes include bonus videos. Keep audio albums
 // focused on music, while still accepting direct MP4/WebM selections.
 if(!songs.length)songs.push(...sources.filter(x=>/\.(mp4|webm)$/i.test(x.name)));
 if(!songs.length||songs.length>200)fail();
 const items=songs.map(e=>({...fileInfo(e.name),e})),lyrics=texts.map(e=>({...fileInfo(e.name),e}));
 const numberOrder=(a,b)=>Number(a.number||0)-Number(b.number||0);
 const entries=items.sort(numberOrder).map((item,k)=>{
  const same=lyrics.filter(t=>t.key&&t.key===item.key&&(!item.number||!t.number||Number(t.number)===Number(item.number)));
  const match=same.length===1?same[0]:null;
  return {index:k+1,filename:item.e.name,title:item.title,number:item.number,synced:!!match,
   audio:async()=>{
    const blob=await item.e.read(256*1024*1024);
    const ext=item.e.name.split('.').pop().toLowerCase();
    return item.e.media?blob:blob.slice(0,blob.size,({m4a:'audio/mp4',mp3:'audio/mpeg',opus:'audio/ogg'})[ext]||'audio/'+ext);
   },
   text:async()=>match?decoder.decode(await (await match.e.read(512*1024)).arrayBuffer()):''};
 });
 if(usePlaylist){
  const lists=sources.filter(e=>/\.m3u8?$/i.test(e.name));
  if(lists.length>1)fail();
  if(lists.length===1)return orderPlaylist(decoder.decode(await (await lists[0].read(512*1024)).arrayBuffer()),entries);
 }
 return entries;
}
