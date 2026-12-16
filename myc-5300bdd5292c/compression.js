// The packer produces single gzip members. Keep one exact output allocation and
// accept the raw response too (some servers already apply Content-Encoding).
const limit=32*1024*1024
export function decode64(s){
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s)
 const padding=s.endsWith('==')?2:s.endsWith('=')?1:0
 const bytes=new Uint8Array(s.length/4*3-padding)
 // A character iterator over the full string creates millions of temporary elements.
 for(let i=0,j=0;i<s.length;i+=32768){
  const block=atob(s.slice(i,i+32768))
  for(let k=0;k<block.length;k++)bytes[j++]=block.charCodeAt(k)
 }
 return bytes
}
export async function inflate(bytes){
 if(bytes[0]!==31||bytes[1]!==139)return bytes
 if(bytes.length<18||bytes[2]!==8)throw Error('gzip header')
 const trailer=new DataView(bytes.buffer,bytes.byteOffset+bytes.length-8,8)
 const n=trailer.getUint32(4,true)
 if(!n||n>limit)throw Error('asset length')
 if(typeof DecompressionStream==='function'&&typeof Blob.prototype.stream==='function'){
  try{
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   const buffer=await new Response(stream).arrayBuffer()
   if(buffer.byteLength===n)return new Uint8Array(buffer)
  }catch(e){ /* Older WebViews may expose streams without supporting gzip. */ }
 }
 return readMember(bytes,n,trailer.getUint32(0,true))
}

// RFC 1951 for browsers without streaming gzip. World files include a name.
function readMember(data,n,checksum){
 if(data[3]&~8)throw Error('gzip flags')
 let bit=80,at=0
 const end=(data.length-8)*8,out=new Uint8Array(n)
 if(data[3]&8){
  const stop=data.indexOf(0,10)
  if(stop===-1||stop*8>=end)throw Error('gzip name')
  bit=(stop+1)*8
 }
 function peek(bits){
  const i=bit>>>3
  return ((data[i]|data[i+1]<<8|data[i+2]<<16) >>> (bit&7)) & ((1<<bits)-1)
 }
 function read(bits){
  const value=peek(bits);bit+=bits
  if(bit>end)throw Error('truncated stream')
  return value
 }
 function table(lengths){
  const counts=new Uint16Array(16),next=new Uint16Array(16)
  let max=0
  for(const w of lengths)if(w){counts[w]++;max=Math.max(max,w)}
  const lut=new Uint16Array(1<<max)
  for(let w=1;w<=max;w++)next[w]=(next[w-1]+counts[w-1])<<1
  for(let sym=0;sym<lengths.length;sym++){
   const w=lengths[sym];if(!w)continue
   let code=next[w]++,rev=0
   if(code>=1<<w)throw Error('invalid code')
   for(let j=0;j<w;j++,code>>>=1)rev=rev*2+(code&1)
   for(let j=rev;j<lut.length;j+=1<<w)lut[j]=sym<<4|w
  }
  return ()=>{
   const entry=lut[peek(max)];bit+=entry&15
   if(!entry||bit>end)throw Error('invalid symbol')
   return entry>>>4
  }
 }
 const lengths=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258]
 const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]
 let last=false
 while(!last){
  last=read(1)
  const kind=read(2)
  if(!kind){
   bit=(bit+7)&~7
   const len=read(16)
   if((read(16)^len)!==65535||at+len>n||bit+8*len>end)throw Error('block size')
   out.set(data.subarray(bit>>3,(bit>>3)+len),at);at+=len;bit+=len*8;continue
  }
  let symbol,distance
  if(kind===1){
   symbol=table(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8))
   distance=table(new Uint8Array(32).fill(5))
  }else if(kind===2){
   const nl=257+read(5),nd=read(5)+1,nc=read(4)+4,cl=new Uint8Array(19)
   for(let i=0;i<nc;i++)cl[order[i]]=read(3)
   const code=table(cl),widths=[]
   while(widths.length<nl+nd){
    const a=code()
    if(a<16)widths.push(a)
    else{
     if(a===16&&!widths.length)throw Error('missing repeat')
     const value=a===16?widths[widths.length-1]:0
     let count=a===16?3+read(2):a===17?3+read(3):11+read(7)
     while(count-->0)widths.push(value)
    }
   }
   if(widths.length!==nl+nd||!widths[256])throw Error('code lengths')
   symbol=table(widths.slice(0,nl));distance=table(widths.slice(nl))
  }else throw Error('reserved block')
  for(;;){
   const c=symbol()
   if(c===256)break
   if(at>=n||c>285)throw Error('output limit')
   if(c<256){out[at++]=c;continue}
   const k=c-257,len=lengths[k]+read(k===28?0:Math.max(0,(k>>2)-1))
   const d=distance(),extra=(d>>1)-1
   const delta=d<4?d+1:1+((2+(d&1))<<extra)+read(extra)
   if(d>29||at<delta||at+len>n)throw Error('invalid match')
   for(let i=0;i<len;i++){out[at]=out[at-delta];at++}
  }
 }
 const crcTable=new Uint32Array(256)
 for(let i=0;i<256;i++){
  let a=i;for(let j=0;j<8;j++)a=(a>>>1)^((a&1)?0xedb88320:0)
  crcTable[i]=a
 }
 let crc=-1
 for(let i=0;i<at;i++)crc=(crc>>>8)^crcTable[(crc^out[i])&255]
 if(at!==n||(~crc>>>0)!==checksum)throw Error('asset checksum')
 return out
}
