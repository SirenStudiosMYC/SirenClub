import {heroes} from './arc.js'
import {decode64,inflate} from './compression.js'

// Inline HTML stores bytes in inert nodes. Release each node as soon as
// its asset is read. A hosted build supplies relative URLs instead.
function take(url){
 const node=document.getElementById(url.slice(1))
 if(!node)throw Error('Missing resource')
 const src=node.textContent;node.remove()
 return src
}
export function initSound(){
 for(const [name,url] of Object.entries(window.MYCAudio||{})){
  if(!url.startsWith('#'))continue
  const mime=name.endsWith('mp3')?'audio/mpeg':'audio/wav'
  Object.defineProperty(window.MYCAudio,name,{configurable:true,get(){
   const value=URL.createObjectURL(new Blob([decode64(take(url))],{type:mime}))
   Object.defineProperty(window.MYCAudio,name,{value,enumerable:true})
   return value
  }})
 }
}
async function remote(url){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000)
 try{
  const response=await fetch(url,{signal:ctrl.signal})
  if(!response.ok)throw Error('Resource HTTP '+response.status)
  return new Uint8Array(await response.arrayBuffer())
 }finally{clearTimeout(timer)}
}

export function assetQueue({T,tex,loader,gfx,maps,bank,texMap,compact}){
 const resources=window.ART
 const start=['plume','sky',...heroes,'OldSchool','Kintsugi','Throne','Po','Dipsy','LaaLaa','Tinky']
 async function loadOne(k){
  const url=resources[k],embedded=url.startsWith('#'),hosted=url.startsWith('./')
  const image=Object.prototype.hasOwnProperty.call(texMap,k)
  let data=embedded?take(url):url
  resources[k]=null
  let bytes
  if(embedded||!hosted&&!image){
   bytes=decode64(data);data=null
  }
  for(let attempt=0;;attempt++){
   try{
    if(image){
     const local=embedded?URL.createObjectURL(new Blob([bytes],{type:window.MYCImages[k]})):null
     try{
      const map=await tex.loadAsync(local||url)
      map.anisotropy=Math.min(compact?2:6,gfx.capabilities.getMaxAnisotropy())
      if(texMap[k])map.colorSpace=T.SRGBColorSpace
      maps[k]=map
     }finally{if(local)URL.revokeObjectURL(local)}
    }else{
     const binary=await inflate(hosted?await remote(url):bytes)
     if(k.startsWith('World')){
      if(binary.byteLength%30!==0)throw Error('Invalid landscape')
      bank[k]=new Int16Array(binary.buffer,binary.byteOffset,binary.byteLength/2)
     }else{
      const {scene,animations}=await loader.parseAsync(binary.buffer,'')
      // Retain the live objects only, so GLTFParser and the input buffer can be collected.
      bank[k]={scene,animations}
     }
    }
    return
   }catch(e){
    if(!hosted||attempt===2)throw e
    await new Promise(r=>setTimeout(r,300*(attempt+1)))
   }
  }
 }
 return async menu=>{
  const jobs=menu?start.slice():Object.keys(resources).filter(k=>resources[k])
  const total=jobs.length,bar=document.querySelector('#loader i'),msg=document.querySelector('#msg')
  const es=document.documentElement.lang==='es'
  let done=0
  function report(){
   const percent=Math.round(done*100/total)
   if(document.querySelector('#retry')?.hidden===false)return
   bar.style.width=percent+'%'
   bar.parentElement.setAttribute('aria-valuenow',percent)
   document.querySelector('#percent').textContent=percent+'%'
   msg.textContent=menu?(es?'Cargando personajes':'Loading characters'):(es?'Cargando escenarios':'Loading worlds')
  }
  async function worker(){
   while(jobs.length){
    const key=jobs.shift()
    await loadOne(key);done++;report()
    if(compact)await new Promise(r=>setTimeout(r,0))
   }
  }
  report()
  await Promise.all(Array.from({length:compact?1:3},worker))
  if(!menu)window.ART=null
 }
}

// Menu-only assets have no gameplay owners once the character is selected.
export function releaseModel(bank,name){
 const entry=bank[name];if(!entry)return
 const used=new Set()
 const drop=o=>{if(!o||used.has(o))return;used.add(o);o.dispose?.()}
 entry.scene.traverse(o=>{
  if(!o.isMesh)return
  drop(o.geometry)
  for(const mat of [o.material].flat()){
   for(const slot of Object.values(mat))if(slot?.isTexture){
    if(!used.has(slot))slot.image?.close?.()
    drop(slot)
   }
   drop(mat)
  }
 })
 delete bank[name]
}
