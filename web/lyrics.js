// Read only the selected file's lyrics. Never interpret filenames, cover
// art, comments, URLs or artist/title fields as lyrics.
const limit=512*1024;
const ascii=(u,i,n)=>String.fromCharCode(...u.subarray(i,i+n));
const decode=(u,encoding)=>new TextDecoder(encoding,{fatal:true}).decode(u).replace(/\0+$/,'');
function id3(u,view){
 const v=u[3];
 if((v!==3&&v!==4)||(u[5]&0xc0))return '';
 const sync=i=>u[i]*2097152+u[i+1]*16384+u[i+2]*128+u[i+3];
 const end=10+sync(6);
 if(end>u.length||end>32*1024*1024)return '';
 for(let i=10;i+10<=end&&u[i];){
  const type=ascii(u,i,4),size=v===4?sync(i+4):view.getUint32(i+4);
  const start=i+10,stop=start+size;
  if(!size||stop>end)return '';
  if(type==='USLT'&&size>5&&size<=limit&&!u[i+9]){
   const enc=u[start],stride=enc===1||enc===2?2:1;
   if(enc>3)return '';
   const desc=start+4;
   let j=desc;
   for(;j+stride<=stop;j+=stride)if(!u[j]&&(stride===1||!u[j+1]))break;
   j+=stride;
   if(j>=stop)return '';
   const be=u[j]===254&&u[j+1]===255||(u[j]!==255&&u[desc]===254);
   return decode(u.subarray(j,stop),['windows-1252',be?'utf-16be':'utf-16le','utf-16be','utf-8'][enc]);
  }
  i=stop;
 }
 return '';
}

function mp4(u,view){
 // iTunes-style moov/udta/meta/ilst/©lyr/data. Walk only the metadata tree.
 let budget=10000;
 function read(pos,end,parent,depth){
  while(pos+8<=end&&--budget>0){
   const name=ascii(u,pos+4,4);
   let len=view.getUint32(pos),header=8;
   if(len===1){
    if(pos+16>end||view.getUint32(pos+8))return '';
    len=view.getUint32(pos+12);header=16;
   }
   if(len<header||pos+len>end)return '';
   const start=pos+header,stop=pos+len;
   if(parent==='©lyr'&&name==='data'&&len>=header+8&&len<=limit){
    const type=view.getUint32(start);
    if(type===1||type===2)return decode(u.subarray(start+8,stop),type===1?'utf-8':'utf-16be');
   }
   if(depth<6&&['moov','udta','meta','ilst','©lyr'].includes(name)){
    const text=read(start+(name==='meta'?4:0),stop,name,depth+1);
    if(text)return text;
   }
   pos=stop;
  }
  return '';
 }
 return read(0,u.length,'',0);
}
export function embeddedLyrics(buffer){
 try{
  const u=new Uint8Array(buffer),view=new DataView(buffer);
  if(ascii(u,0,3)==='ID3')return id3(u,view);
  if(ascii(u,4,4)==='ftyp')return mp4(u,view);
 }catch{ /* Bad optional metadata is audio-only. */ }
 return '';
}
