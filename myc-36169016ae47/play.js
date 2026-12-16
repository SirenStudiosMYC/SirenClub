import {creature,species} from './bestiary.js'
import {ranged,prop,carry} from './arsenal.js'
import {secondaryMotion} from './obsidian.js'
import {variant,kindle} from './nova.js'
import {assetQueue,initSound,releaseModel} from './assets.js'
initSound()
import {realm} from './arc.js'
import {fitUmbra,castSeconds,impactTime,disperse} from './ember.js'
import {hall,nightclub} from './throne.js'
import {fallingBody} from './fall.js'
import {preferences} from './preferences.js'
import {title,profile,persist,cities,itemName,modelName,heroes,heroName,kitFor} from './arc.js'
import {dressGold} from './aureo.js'
import {createFrontiers,centre,arts,signature} from './frontiers.js'
import {eclipse,curses} from './eclipse.js'
import * as T from "./three.js"
import {GLTFLoader} from './gltf.js'
import {createTempest} from './tempest.js'
import {createRupture} from './rupture.js'
import {clone} from './skin.js'
import {mergeGeometries} from './buf.js'
const $=s=>document.querySelector(s), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), PI=Math.PI,TAU=PI*2, clamp=T.MathUtils.clamp,
 opts=new URLSearchParams([location.search.slice(1),location.hash.slice(1)].filter(Boolean).join('&')), qa=opts.get('route'), preview=opts.get('scene'),
 canvas=$('#world'), menu=$('#menu'), cover=$('#cover'), flash=$('#flash'), meter=$('#meter'), fxBus=new VeilAudio()
let touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&matchMedia('(hover:none)').matches||opts.has('mobile'), perf=opts.has('perf'), muted=false,paused=false,choice=false,over=false,lang=opts.get('lang')==='es'?'es':'en'
const compact=touch||!!window.MYCCompact
const prefs=preferences(compact,opts),pv=prefs.values
document.documentElement.lang=lang=pv[8]?'es':'en';muted=fxBus.muted=prefs.muted
let shaking=!!pv[9]
const say=(en,es)=>lang==='es'?es:en
document.documentElement.classList.toggle('myc-touch',touch)
if(!window.WebGL2RenderingContext)throw Error('WebGL 2')
const gfx=new T.WebGLRenderer({canvas,alpha:false,antialias:!compact,powerPreference:compact?'default':'high-performance',preserveDrawingBuffer:!!preview||!!qa})
const errors=[]
gfx.debug.onShaderError=(gl,program,vs,fs)=>{errors.push([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'));console.error(errors.at(-1))}
let graphicsLost=false,recovery,wasHidden=false
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 if(graphicsLost)return
 graphicsLost=true;wasHidden=cover.hidden;cover.hidden=false
 $('#msg').textContent=say('Restoring graphics…','Recuperando gráficos…')
 fxBus.pause(true)
 recovery=setTimeout(()=>{if(graphicsLost)fail(Error('WebGL context lost'))},10000)
})
canvas.addEventListener('webglcontextrestored',()=>{
 clearTimeout(recovery);graphicsLost=false;$('#retry').hidden=true
 needsRefresh=true;size();fxBus.pause(paused);cover.hidden=wasHidden
 if(!wasHidden)$('#msg').textContent=say('Loading…','Cargando…')
})
gfx.toneMapping=T.ACESFilmicToneMapping;gfx.toneMappingExposure=.97
gfx.shadowMap.enabled=!compact;gfx.shadowMap.type=T.PCFSoftShadowMap
const world=new T.Scene(), cam=new T.PerspectiveCamera(50,1,.055,365), rig=new VeilCamera(cam)
let needsRefresh=true
function size(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
 needsRefresh=true
 const scale=Math.min(Math.min(devicePixelRatio||1,compact?1.15:1.55)*(.7+.15*pv[1]),Math.sqrt((compact?1100000:5950000)/(w*h)),4096/Math.max(w,h))
 if(gfx.getPixelRatio()!==scale)gfx.setPixelRatio(scale)
 gfx.setSize(w,h,false)
}
addEventListener('resize',size);size()
const tex=new T.TextureLoader(), loader=new GLTFLoader(),bank={}, maps={}, texMap={sky:1,plume:0,city:1,radiance:1}
const loadAssets=assetQueue({T,tex,loader,gfx,maps,bank,texMap,compact})
await loadAssets(true)

// Lite embeds the shared Walnut material and its texture pair only once.
const walnut=bank.OldSchool.scene.getObjectByProperty('isMesh',true).material
bank.Kintsugi.scene.traverse(o=>{if(o.isMesh&&o.material.name==='SharedWalnut')o.material=walnut})
const piece=name=>ranged[name]?prop(name):['OldSchool','Kintsugi'].includes(name)?bank[name].scene.clone():bank.Arc.scene.getObjectByName(name).clone()
if(qa||preview){profile.map=clamp(+opts.get('map')||0,0,5);profile.mode=0}
maps.sky.mapping=T.EquirectangularReflectionMapping
world.background=maps.sky;world.backgroundIntensity=.64;world.environment=maps.sky;world.environmentIntensity=.36;world.fog=new T.FogExp2(0x203055,.0109)
// Match the one-metre fillets at the four real curb returns.
let zone=0,frontiers,walking=false,jumps=0,spin=0
const terrain=p=>realm(zone)||zone?0:p.z<-110?0:Math.hypot(Math.max(0,10-Math.abs(p.x)),Math.max(0,10-Math.abs(p.z)))<.979 ? .14 : 0
const hemi=new T.HemisphereLight(0xbcd1ff,0x5f5192,.92),sun=new T.DirectionalLight(0xbbe6ff,1.37),key=new T.DirectionalLight(0xb999ff,.94)
sun.position.set(-6,10,-8);key.position.set(4,4,5)
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536); Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.5,far:54});sun.shadow.normalBias=.024;sun.shadow.bias=-.0003
world.add(hemi,sun,key,sun.target,key.target)
const fpsLabel=document.createElement('output')
fpsLabel.id='live-fps'
document.body.appendChild(fpsLabel)
let fpsTime=0,fpsSamples=0
function countFrame(){
 if(!pv[11])return
 const now=performance.now()
 if(!fpsTime)fpsTime=now
 fpsSamples++
 if(now-fpsTime>350){fpsLabel.textContent=Math.round(fpsSamples*1000/(now-fpsTime))+' FPS';fpsSamples=0;fpsTime=now}
}
function applyOptions(i=-1){
 document.documentElement.lang=lang=pv[8]?'es':'en'
 document.body.classList.toggle('still-menu',!pv[10])
 fpsLabel.hidden=!pv[11]
 if(i===11||i===-1){fpsSamples=fpsTime=0;fpsLabel.textContent='— FPS'}
 shaking=!!pv[9]
 if(muted!==prefs.muted){muted=prefs.muted;fxBus.setMuted(muted)}
 fxBus.setLevels(pv.slice(4,8).map(n=>n/10))
 if(i===-1||i>=0&&i<=3){
  const q=pv[0]
  gfx.toneMappingExposure=.97*2**((pv[3]-3)*.2)
  gfx.shadowMap.enabled=q>0&&(!compact||q>=2)
  const n=compact?[256,384,512,768][q]:[512,1024,1536,2048][q]
  if(sun.shadow.mapSize.x!==n){
   sun.shadow.map?.dispose();sun.shadow.map=null
   sun.shadow.mapSize.set(n,n)
   sun.shadow.needsUpdate=true
  }
  size()
 }
}
function adjust(i,dir=1){
 prefs.change(i,dir);applyOptions(i)
 if(i===4||i===6)fxBus.play('swing')
 if(i===8)try{
  const u=new URL(location.href),hash=new URLSearchParams(u.hash.slice(1))
  hash.delete('lang');u.hash=hash.toString();u.searchParams.set('lang',lang)
  history.replaceState(null,'',u)
 }catch{}
}
function useLanguage(locale){
 if(!locale||locale===lang)return
 lang=locale;pv[8]=+(locale==='es');document.documentElement.lang=lang;prefs.save()
}
applyOptions()
const rainTime={value:0}
const cast=new T.Group(),stuff=new T.Group();world.add(cast,stuff)
let seed=1793
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const flareMap=(()=>{let c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);[[0,1],[.13,.67],[.35,.24],[.68,.06],[1,0]].forEach(t=>v.addColorStop(t[0],'rgba(255,255,255,'+t[1]+')'));g.fillStyle=v;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)})()
function halo(color,w,opacity=1){let m=new T.Sprite(new T.SpriteMaterial({map:flareMap,color,blending:T.AdditiveBlending,depthWrite:false,opacity}));m.scale.setScalar(w);return m}
// Collect nearby window and lantern vertices into a single atmospheric glow pass.
function cityLights(root){
 const cells=new Map(), pos=[],rgb=[],radius=[],v=V()
 root.updateMatrixWorld()
 root.traverse(o=>{
  if(!o.isMesh)return
  const slot=o.material.name
  if(!['ND_Amber','ND_Opal','ND_Rose','ND_Mint','NS_Tail','NS_Lamp','NS_Ice','NS_Walk','ND_Vesper','ND_Ruby'].includes(slot))return
  const a=o.geometry.attributes.position
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
   if(v.y<.7 || v.x*v.x+v.z*v.z>60*60)continue
   const key=slot+' '+Math.round(v.x/2)+' '+Math.round(v.y/2)+' '+Math.round(v.z/2)
   let c=cells.get(key);if(!c)cells.set(key,c={p:V(),n:0,slot})
   c.p.add(v);c.n++
  }
 })
 for(const {p,n,slot} of cells.values()){
  if(n<4)continue
  p.multiplyScalar(1/n);p.x*=.986;p.z*=.986
  pos.push(p.x,p.y,p.z)
  const lamp=slot==='NS_Lamp'||slot==='ND_Amber',window=slot==='ND_Vesper'||slot==='ND_Rose',red=slot==='NS_Tail'||slot==='ND_Ruby'
  rgb.push(...(lamp?[1,.41,.13]:window?[.58,.11,.92]:red?[1,.035,.018]:[.09,.72,1]))
  radius.push(lamp?2.4:window?4.3:2.8)
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('tint',new T.Float32BufferAttribute(rgb,3));geom.setAttribute('width',new T.Float32BufferAttribute(radius,1))
 const mat=new T.ShaderMaterial({uniforms:{resolution:{value:gfx.domElement.height}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:'attribute vec3 tint;attribute float width;uniform float resolution;varying vec3 col;void main(){vec4 p=modelViewMatrix*vec4(position,1.);col=tint*max(0.,1.+p.z/74.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(resolution*width*projectionMatrix[1][1]*.5/max(1.,-p.z),1.,180.);}',
  fragmentShader:'varying vec3 col;void main(){vec2 d=gl_PointCoord-.5;float a=exp(-14.*dot(d,d));gl_FragColor=vec4(col,.35*a);}'})
 const lights=new T.Points(geom,mat);lights.onBeforeRender=renderer=>{mat.uniforms.resolution.value=renderer.getRenderTarget()?.height||renderer.domElement.height}
 world.add(lights);traces.push(lights)
}
const pool={}, actors=[],shots=[], effects=[]
const shadowCoven=eclipse(stuff,terrain)
const parked=[]
for(let j=0;j<4;j++){
 const a=PI*j/2
 for(const [x,y] of [[7.578,24.9+j*.621],[-7.578,27.6+j*1.638],[(-1)**j*7.578,41.15+j*1.367]]){
  parked.push([x*Math.cos(a)-y*Math.sin(a),-x*Math.sin(a)-y*Math.cos(a),j%2?2.54:1.06,j%2?1.06:2.54])
 }
}
function limits(x){
 const m=profile.map
 return [x<119?0:(m%2?1:-1)*(m%5)*.65*Math.sin((x-119)/(4.2+m*.73)),9+T.MathUtils.smoothstep(x,119,131)*(4.3-m%3*.66+1.4*Math.cos(x/(4.6+m*.58)))]
}
function protect(p,r=.41){
 if(realm(zone)||zone){
   p.x=clamp(p.x,-16.55+r,16.55-r);p.z=clamp(p.z,-centre(zone)-(zone?37:17)+r,-centre(zone)+(zone?37:17)-r)
   return p
 }
 const lock=!cruise
 const lead=centre(zone)+(zone?37:lock?17:75)
 p.z=clamp(p.z,-lead+r,zone?(lock?37:76)-centre(zone)-r:(lock?17:75)-r)
 if(!zone&&lock)p.x=clamp(p.x,-17+r,17-r)
 if(zone||p.z<-50){
  const [bend,edge]=limits(-p.z)
  p.x=clamp(p.x,bend-edge+r,bend+edge-r)
  return p
 }
 p.x=clamp(p.x,-75+r,75-r)
 // Walk around the rounded arcade corners and down all four streets.
 const ax=Math.abs(p.x),az=Math.abs(p.z)
 if(Math.min(ax,az)>11-r){
  const x=Math.max(0,23.65-ax),z=Math.max(0,23.65-az),d=Math.hypot(x,z),limit=11.8+r
  if(d<limit){
   if(!d){if(ax>az)p.z=Math.sign(p.z)*(23.65-limit);else p.x=Math.sign(p.x)*(23.65-limit)}
   else {p.x-=Math.sign(p.x)*x*(limit/d-1);p.z-=Math.sign(p.z)*z*(limit/d-1)}
  }
 }
 if(Math.max(ax,az)>19&&Math.max(ax,az)<50){
  for(const [x,z,w,h] of parked){
   const dx=p.x-x,dz=p.z-z,rx=w+r-Math.abs(dx),rz=h+r-Math.abs(dz)
   if(rx>0&&rz>0){if(rx<rz)p.x+=Math.sign(dx||1)*rx;else p.z+=Math.sign(dz||1)*rz}
  }
 }
 return p
}
function clearance(p,dx,dz,max,slope){
 // Only architecture, not the playable limits, should retract the camera.
 for(let i=.65;i<=max+.23;i+=.25){
  const x=Math.abs(p.x+dx*i),z=p.z+dz*i
  if(z<-50){
   if(x>10+8*T.MathUtils.smoothstep(-z,110,124))return Math.max(.65,i-.33)
  }else{
   if(Math.hypot(Math.max(0,23.65-x),Math.max(0,23.65-Math.abs(z)))<11.93)return Math.max(.65,i-.33)
   if(i*slope+p.y<.7&&parked.some(([px,pz,w,h])=>Math.abs(p.x+dx*i-px)<w+.2&&Math.abs(z-pz)<h+.2))return Math.max(.65,i-.33)
  }
 }
 return max
}
function route(from,to,out){
 out.copy(to).sub(from).setY(0)
 if(Math.min(from.z,to.z)<-112&&Math.max(from.z,to.z)>-112&&Math.abs(from.x)>8.5){
  out.set(-from.x,0,-111-from.z)
 }else if(!zone&&Math.max(Math.abs(from.x),Math.abs(from.z))>16){
  // Route enemies through the intersection even when the player turns down a side street.
  if(Math.abs(from.x)>16&&Math.abs(to.z)>12)out.set(-from.x,0,clamp(to.z,-5,5)-from.z)
  else if(Math.abs(from.z)>16&&Math.abs(to.x)>12)out.set(clamp(to.x,-5,5)-from.x,0,-from.z)
  else if(Math.abs(from.z)>21&&Math.abs(from.x)>5.4&&Math.abs(to.z-from.z)>4)out.x=-Math.sign(from.x)*Math.abs(out.z)*.6
  else if(Math.abs(from.x)>21&&Math.abs(from.z)>5.4&&Math.abs(to.x-from.x)>4)out.z=-Math.sign(from.z)*Math.abs(out.x)*.6
 }
 return out.normalize()
}
function actor(id,x,z){
 let a=pool[id]?.pop()
 if(!a){
  if(species[id]&&!bank[id])bank[id]=creature(id)
  const group=new T.Group(), model=clone(bank[id].scene),mixer=new T.AnimationMixer(model),actions={}
  const playable=heroes.includes(id)
  const cloth=playable?dressGold(model,null,piece(modelName(kitFor(id)))):null
  const physics=(id==='Obsidian'||id==='AzureBunny')?secondaryMotion(model):null
  model.traverse(o=>{if(o.isMesh){
   o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true
   if(o.isSkinnedMesh){
    o.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',[
     'float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.8);',
     'float crown=smoothstep(-.6,.3,normal.y);',
     'vec3 neonFill=mix(vec3(.23,.073,.175),vec3(.075,.34,.69),.5+.5*normal.x);',
     'float rolled=pow(max(.0,dot(normal,normalize(vec3(-.46,.67,.58)))),2.15);',
     'float coolFill=pow(max(.0,dot(normal,normalize(vec3(.84,.25,.49)))),2.1);',
     ...(species[id]?['outgoingLight+=.37*diffuseColor.rgb*smoothstep(.42,.98,max(diffuseColor.r,diffuseColor.g));']:[]),
     'outgoingLight+=neonFill*rim*(.215+.96*crown)+vec3(.041,.026,.067)*rolled+vec3(.008,.042,.063)*coolFill;',
     '#include <opaque_fragment>'].join('\n'))}
   }
  }})
  if(species[id])model.getObjectByProperty('isSkinnedMesh',true).material.customProgramCacheKey=()=>'species-rim'
  for(const clip of bank[id].animations)actions[clip.name]=mixer.clipAction(clip)
  let shadow=new T.Mesh(new T.PlaneGeometry(2.15,1.45).rotateX(-PI*.5),new T.MeshBasicMaterial({color:0x000006,map:flareMap,transparent:true,depthWrite:false,opacity:.96}));shadow.position.y=.013
  group.add(model,shadow);cast.add(group);let el=null
  if(playable){
   const feet=[]
   model.traverse(o=>{if(o.isBone&&/((left|right)foot|foot_[lr])$/i.test(o.name))feet.push(o)})
   shadow.userData.soles=feet.map(joint=>{
    const decal=new T.Mesh(shadow.geometry,shadow.material.clone())
    decal.scale.set(.54,1,.91)
    decal.material.opacity=.89
    decal.renderOrder=2
    group.add(decal)
    return {joint,decal}
   })
  }
  if(!playable){el=document.createElement('span');$('#enemy').append(el)}
  a={id,group,model,cloth,physics,shadow,mixer,actions,el,p:group.position,v:V()}
 }
 a.group.visible=true;a.group.scale.setScalar(1);a.shadow.position.y=.013;a.kind=-1;a.p.set(x,0,z);a.p.y=terrain(a.p);a.v.set(0,0,0);a.model.position.set(0,0,0);a.model.rotation.set(0,0,0);a.mixer.stopAllAction();a.current=null;a.death=a.wind=a.hit=a.lock=a.burn=a.tick=a.slam=a.daze=0;a.boss=false;a.shattered=false;animate(a,'Idle');return a
}
function animate(a,name,length=0,force=false){
 let next=a.actions[name]||a.actions.Idle;if(!next||(!force&&next===a.current))return
 const blend=a.id==='Aureo'?(length?.094:.125):a.id==='MYC'?.09:.135
 if(a.current)a.current.fadeOut(blend)
 next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).setLoop(length?T.LoopOnce:T.LoopRepeat,length?1:Infinity)
 next.clampWhenFinished=!!length;if(length)next.setDuration(length)
 if(a.current)next.fadeIn(blend)
 next.play()
 if(!a.current)a.mixer.update(0)
 a.current=next
}
function free(a){if(a.el)a.el.style.display='none';a.group.visible=false;(pool[a.id]??=[]).push(a)}

// The avatars are real game actors. Hand the displayed actor straight to combat.
let cruise=false,nightClock=0,mileage=0,steer=0,pace=9.6,ambientCar=0
async function characterScreen(){
 let current=opts.get('character')
 if(!current)try{current=localStorage.getItem('myc.character')}catch{}
 if(!heroes.includes(current))current='MYC'
 if(qa||preview&&!['home','characters','arsenal','maps','options','audio','general'].includes(preview))return actor(current,0,6)
 const roster=Object.fromEntries(heroes.map(id=>[id,actor(id,0,6)]))
 const screen=document.createElement('section')
 screen.id='duo';screen.dataset.ui=''
 screen.innerHTML='<div class="duo-inner">'+
   '<p>'+say('Select your character','Elige tu personaje')+'</p><nav>'+heroes.map(id=>'<button data-id="'+id+'">'+heroName(id)+'</button>').join('')+'</nav>'+
   '<button class="duo-go">'+say('Play','Jugar')+'</button></div>'
 document.body.appendChild(screen)
 const tabs=[...screen.querySelectorAll('[data-id]')],play=screen.querySelector('.duo-go')
 const fill=new T.PointLight(0xffdda0,6,4),rimKey=new T.PointLight(0x63ccff,9,3.1)
 fill.position.set(.82,2.05,7.3);rimKey.position.set(-.6,1.5,5.2);world.add(fill,rimKey)
 const extras=['Po','Dipsy','LaaLaa','Tinky'].map((id,i)=>{
   const b=actor(id,0,6-[1.94,2.02,3.27,3.55][i])
   b.el.remove();b.el=null
   b.group.scale.setScalar([1.55,1.57,1.94,.99][i])
   b.mixer.setTime(.224*i)
   return b
 })
 const chamber=hall(world,bank,maps,halo,extras)
 for(const a of Object.values(roster)){
  a.model.getObjectByName('DisplayProp')?.removeFromParent()
  a.mixer.stopAllAction();a.current=null;animate(a,'Seat')
  if(a.id==='Aureo')a.model.traverse(o=>{
    if(o.isSkinnedMesh&&o.material.name==='Gabardina'){
     o.userData.liveMaterial=o.material;o.material=o.material.clone();o.material.side=T.FrontSide
    }
  })
 }
 const rims=[new T.PointLight(0xff2054,8,4),new T.PointLight(0x0ddaff,9,4)]
 world.add(...rims)
 let reduced=!pv[10]
 let elapsed=preview||reduced?2.2:0,stamp=0,anim=0,done=false,frame=0
 let turn=0,angle=0,pitch=0,lift=0,zoom=0,scale=0,swap=0,city=0,close=0
 let mx=0,my=0,lookX=0,lookY=0,drag=null
 function reset(){turn=angle-Math.atan2(Math.sin(angle),Math.cos(angle));pitch=zoom=0}
 function choose(id){
   if(current!==id){reset();swap=reduced?0:1;fxBus.play('swing')}
   current=id
   roster[id].physics?.step(0,true,true)
   for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.id===id))
   for(const a of Object.values(roster))a.group.visible=a.id===id
   screen.dataset.chosen=id
 }
 for(const b of tabs)b.onclick=()=>choose(b.dataset.id)
 choose(current)
 const cycle=dir=>choose(heroes[(heroes.indexOf(current)+dir+heroes.length)%heroes.length])
 const showcase=new T.Group();world.add(showcase)
 const controller=title(screen,{say,touch,prefs,adjust,current:()=>current,play,preview,lang:()=>lang==='es'?'Español':'English',
   swap:cycle,muted:()=>muted,
   chooseMap:()=>{},changeLanguage:()=>{adjust(8);controller.refresh()},
   sound:()=>{adjust(-2);return muted},
   object:key=>{
    showcase.clear()
    if(key){const obj=piece(key);if(ranged[key])obj.rotation.y=-Math.PI/2;const box=new T.Box3().setFromObject(obj),factor=1.58/box.getSize(V()).length()
     obj.position.copy(box.getCenter(V())).multiplyScalar(-factor);obj.scale.setScalar(factor);showcase.add(obj)}
   }})
 const canTurn=()=>['home','character'].includes(controller.tab())
 screen.addEventListener('pointerdown',e=>{
   fxBus.unlock()
   if(!canTurn()||drag||e.target.closest('button,article,.duo-inner'))return
   if(e.button===1){reset();e.preventDefault();return}
   if(e.button!==0)return
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,dist:0}
   if(e.isTrusted)screen.setPointerCapture(e.pointerId)
   screen.classList.add('dragging')
 })
 screen.addEventListener('pointermove',e=>{
   if(drag?.id===e.pointerId){
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     drag.dist+=Math.hypot(dx,dy)
     turn+=dx/innerWidth*PI*2.25
     pitch=clamp(pitch+dy/innerHeight*1.25,-.48,.62)
     drag.x=e.clientX;drag.y=e.clientY
   }else if(e.pointerType!=='touch'&&!reduced){
     mx=e.clientX*2/innerWidth-1;my=e.clientY*2/innerHeight-1
   }
 })
 screen.addEventListener('pointerleave',()=>{mx=my=0})
 const release=e=>{
   if(drag?.id!==e.pointerId)return
   if(e.type==='pointerup'&&drag.dist<6&&canTurn())zoom=zoom>.3?0:.85
   drag=null;screen.classList.remove('dragging')
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])screen.addEventListener(type,release)
 screen.addEventListener('wheel',e=>{
   if(!canTurn()||e.ctrlKey||e.target.closest('article,.duo-inner'))return
   e.preventDefault();zoom=clamp(zoom-clamp(e.deltaY*(e.deltaMode?.055:.0016),-.24,.24),-.34,1)
 },{passive:false})
 function draw(time){
   if(done)return
   if(graphicsLost||document.hidden){anim=requestAnimationFrame(draw);return}
   const dt=stamp?clamp((time-stamp)/1000,0,.065):0
   elapsed+=dt;stamp=time;reduced=!pv[10];if(reduced)mx=my=0
   const a=roster[current],tab=controller.tab(),portrait=innerWidth/innerHeight<1.04
   const ease=(from,to,rate)=>reduced||preview?to:from+(to-from)*(1-Math.exp(-dt*rate))
   const intro=reduced?0:1-T.MathUtils.smoothstep(elapsed,0,1.62),motion=reduced?2.2:elapsed
   swap=Math.max(0,swap-1.9*dt)
   angle=ease(angle,turn,19);lift=ease(lift,pitch,9)
   scale=ease(scale,canTurn()?zoom:0,7)
   city=ease(city,tab==='maps'||tab==='home'&&controller.row()===3?1:0,4)
   close=ease(close,tab==='character'?1:0,5)
   lookX=ease(lookX,mx,5);lookY=ease(lookY,my,5)
   cam.aspect=innerWidth/innerHeight;cam.fov=portrait?43:36;cam.updateProjectionMatrix()
   const sway=Math.sin(motion*.34)*2.35+lookX*2.8
   const yaw=(portrait?.3*sway-6*intro+4*city:-5.2+sway-15*intro+11*city)*PI/180
   const dist=4.18*(1+.25*intro-.46*scale-.074*close+.24*city+.018*Math.sin(motion*.71)+.09*swap)+(portrait?2.5:0)
   const lateral=portrait?0:Math.min(cam.aspect,2.25)*Math.tan(cam.fov*PI/360)*dist*(.36+.058*close)
   const aim=a.p.y+.714+scale*.405+city*.35-(portrait?.625+.04*close:0)
   const target=V(-lateral*Math.cos(yaw),aim,6-lateral*Math.sin(yaw))
   const raise=.08*lookY+.82*lift+.03*Math.sin(motion*.55)+.14*intro
   cam.position.copy(target).add(V(-dist*Math.sin(yaw),raise+.36+(portrait?.38:0),dist*Math.cos(yaw)))
   cam.lookAt(target)
   a.group.visible=tab!=='arsenal'
   showcase.position.set(0,portrait?1.44:1,6)
   showcase.rotation.set(-.09,Math.sin(motion*.81)*.34,.24)
   showcase.scale.setScalar(portrait?.81:1)
   a.model.rotation.y=PI-.19+angle+.049*Math.sin(motion*.84)-.56*swap*swap-.07*lookX
   a.mixer.update(reduced?0:dt)
   a.physics?.step(dt,reduced,true)
   const spread=portrait?clamp(cam.aspect*1.85,.69,1.06):clamp(cam.aspect/1.78,.78,1.27)
   for(let i=0;i<extras.length;i++){
     const b=extras[i],dx=(portrait?[-1.13,1.13,-1.8,1.8]:[-1.5,1.39,-1.02,2.41])[i]*spread
     b.p.x=dx
     if(i===2)b.group.scale.setScalar(portrait?1.86:1.94)
     b.model.rotation.y=PI+[.21,-.23,.18,-.34][i]+.088*Math.sin(elapsed*(.54+.084*i)+i)
     b.group.visible=tab!=='arsenal'
     b.mixer.update(dt*(.77+.12*i))
     if(i<2){
       rims[i].position.set(dx+(i?.32:-.32),1.18,b.p.z-.83)
       rims[i].intensity=8+Math.sin(elapsed*1.5+i*2)*1.1
     }
   }
   chamber.draw(a,motion,a.group.visible)
   fxBus.update(dt,0);countFrame()
   gfx.render(world,cam)
   cover.hidden=true
   if(!preview)anim=requestAnimationFrame(draw)
   else{
     const copy=document.createElement('canvas')
     copy.width=canvas.width;copy.height=canvas.height
     copy.style='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
     copy.getContext('2d').drawImage(canvas,0,0);canvas.after(copy)
   }
 }
 const result=await new Promise(resolve=>{
   const keydown=e=>{
     if(e.repeat||done)return
     fxBus.unlock()
     if(e.code==='Escape'){controller.back();reset();return}
     if(controller.tab()==='options'){controller.optionKey(e);return}
     if(canTurn()){
       if(e.code==='Home'){reset();return}
       if(e.code==='PageUp'||e.code==='PageDown'){e.preventDefault();zoom=clamp(zoom+(e.code==='PageUp'?.16:-.16),-.34,1);return}
       if(['KeyC','ArrowLeft','ArrowRight'].includes(e.code)){
         e.preventDefault();cycle(e.code==='ArrowLeft'?-1:1);controller.refreshHero();return
       }
     }
     if(controller.tab()==='home'&&['ArrowUp','KeyW','ArrowDown','KeyS'].includes(e.code)){
       e.preventDefault();document.activeElement?.blur();controller.move(['ArrowUp','KeyW'].includes(e.code)?-1:1);return
     }
     if(e.code==='Enter'&&!document.activeElement?.matches('#duo button')){
       e.preventDefault()
       if(controller.tab()==='home')controller.accept()
       else play.click()
     }
   }
   addEventListener('keydown',keydown)
   play.onclick=()=>{
     if(done)return
     done=true;cancelAnimationFrame(anim);removeEventListener('keydown',keydown)
     try{localStorage.setItem('myc.character',current)}catch{}
     fxBus.unlock()
     chamber.close();screen.remove();world.remove(fill,rimKey,showcase,...rims)
     for(const b of extras){cast.remove(b.group);b.mixer.stopAllAction();b.shadow.geometry.dispose();b.shadow.material.dispose()}
     for(const light of rims)light.dispose?.()
     extras.length=0;rims.length=0
     const a=roster[current]
     for(const other of Object.values(roster))if(other!==a){
       cast.remove(other.group);other.mixer.stopAllAction()
       other.shadow.geometry.dispose();other.shadow.material.dispose()
       for(const s of other.shadow.userData.soles)s.decal.material.dispose()
     }
     a.group.visible=true
     a.model.traverse(o=>{if(o.userData.liveMaterial){o.material.dispose();o.material=o.userData.liveMaterial;delete o.userData.liveMaterial}})
     a.mixer.stopAllAction();a.current=null;animate(a,'Idle');a.model.rotation.y=0;a.cloth?.step(0,true);a.physics?.step(0,true)
     resolve(a)
   }
   draw(performance.now())
 })
 return result
}
const hero=await characterScreen()
cover.hidden=false
releaseModel(bank,'Throne')
for(const id of heroes)if(id!==hero.id)releaseModel(bank,id)
gfx.renderLists.dispose()
await loadAssets(false)
const cab=piece('Taxi');cab.rotation.y=-PI/2
const taxiGroup=new T.Group();taxiGroup.add(cab)

const district=bank.District.scene,ground=bank.Road.scene,street=bank.Street.scene,omen=bank.Omen.scene,ferris=bank.Ferris.scene,courier=taxiGroup
const surfaces=new Map()
for(const built of [district,ground,street,omen,ferris,courier,bank.Distant?.scene,bank.Stalls?.scene]){
 if(!built)continue
 world.add(built)
 built.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,key=m.name
  if(surfaces.has(key)){
   o.material=surfaces.get(key)
   // Architectural lights pierce some of the fine mist at the far end.
   if(built===bank.Distant?.scene&&['ND_Mint','ND_Opal','ND_Vesper','ND_Rose','ND_Amber'].includes(key)){
    o.material=o.material.clone()
    o.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
     'vec3 panes=gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,panes,.29);')}
   }
   return
  }
  surfaces.set(key,m)
  if(m.map)m.map.anisotropy=Math.min(touch?3:8,gfx.capabilities.getMaxAnisotropy())
  if(m.emissiveMap)m.emissiveMap.anisotropy=Math.min(touch?2:4,gfx.capabilities.getMaxAnisotropy())
  if(key==='ND_Signs')m.emissiveIntensity=1.14
  if(key.startsWith('NO_')&&m.transparent){
   m.depthWrite=false;m.blending=T.AdditiveBlending;m.side=T.DoubleSide;m.forceSinglePass=true
   m.emissiveIntensity*=.54
  }
 })
}
omen.position.set(-6.4,10.35,-21);omen.scale.setScalar(.88)
ferris.position.set(74,23,-3);ferris.rotation.y=-Math.PI/2
courier.position.set(2.7,0,-24)
const groundMat=surfaces.get('NR_Junction')
groundMat.emissiveIntensity=1.34
groundMat.normalScale.set(.80,.80)
ground.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
for(const [key,m] of surfaces){
 if(/NR_Junction|WT_Road|WT_Walk/.test(key)){
  m.roughnessMap=m.metalnessMap=null;m.roughness=.88;m.metalness=.015;m.envMapIntensity=.17
 }
}
const traces=[];cityLights(district);cityLights(street)
const rosette=halo(0x9c77ff,21,.24)
rosette.position.set(0,12.84,-105.3)
world.add(rosette)
const aura=halo(0x308fff,16,.39)
aura.position.set(0,.3,1.3);omen.add(aura)
const stopLight=new T.PointLight(0xff182d,2.1,4.1),runningLight=new T.PointLight(0x75dfff,14,6)
stopLight.position.set(0,.4,2.86);runningLight.position.set(0,.79,-2.63);courier.add(stopLight,runningLight)
for(const x of [-1,1]){
 const trace=halo(0xff143c,1.63,.74);trace.position.set(x*.69,.67,2.4);courier.add(trace)
}
courier.traverse(o=>{if(o.isMesh)o.castShadow=true})
for(const x of [-1,1]){
 let l=new T.PointLight(x<0?0xff6749:0xea67f8,64,15,2);l.position.set(x*10,3.5,-11);world.add(l)
 let p=new T.PointLight(x===-1?0x53beff:0x865fea,29,12,2);p.position.set(x*6,3,3);world.add(p)
}

// Keep the old skyline behind the junction, clear the northbound lane.
if(bank.Distant)bank.Distant.scene.position.z=210
frontiers=createFrontiers({world,cam,touch,bank,clone,maps,hemi,sun,key,terrain,groundMat,ground,old:[...traces,ground,street,omen,ferris,district,rosette,courier,bank.Distant?.scene,bank.Stalls?.scene].filter(Boolean)})
animateDistrict(0,hero.p)
const kit=kitFor(hero.id),gun=kit>=2
fxBus.enterGame()
const party=nightclub(world,maps.plume,touch)
hero.model.getObjectByName('DisplayProp')?.removeFromParent()


// The twist is independent of movement, target-facing yaw and the current upper body clip.
const jumpPivot=new T.Group()
hero.group.add(jumpPivot);jumpPivot.add(hero.model)
let keys={},joy={x:0,y:0},look=null,stick=null,t=0,clock=0,hp=100,maxHp=100,stamina=100,charge=0,kills=0,score=0,chain=0,combo=0,level=1,xp=0,wave=1,remaining=0,gap=0,dash=0,cd=0,jump=0,grace=1.6,ult=0,shock=0,wind=0,shake=0,sprint=false,chainStep=0,idx=0,follow=null,swung=false
const ui=new VeilUI(input,kit),up=V(0,1,0),forward=V(0,0,-1),axis=V(),dashVec=V(),bone=V()
const groundDist=a=>Math.hypot(a.p.x-hero.p.x,a.p.z-hero.p.z)
const target=()=>{
 let best=Infinity,result
 for(const a of actors)if(a.hp>0&&a.age>.48){let dist=groundDist(a);if(dist<best){best=dist;result=a}}
 return result
}
const tempest=createTempest({world:stuff,touch,cam,terrain}),gore=createRupture(stuff,terrain,touch)
const ranks=Array(8).fill(0),tints=[0x379bff,0xff9837,0xaeffff,0xc394ff,0x46ffac,0xff4f29,0xffe680,0xff2455,0x779bff,0xffb738]
let bodySerial=0,boss=null,mini=null,forgeTime=0,ultimateId=clamp(Number(opts.get('power'))|0,0,9),queued=0,storm=null,anchor=V(),recover=0,atkTime=.53

const powerLevels=Array(10).fill(1),skillName=i=>curses[i]?.[lang==='es'?1:2]||''
let secondId=-1,charge2=0,casting=ultimateId,castRank=1,retune=-1,axeColor=tints[ultimateId],axeBase=null
let bind=0,bindMax=0,captor=null,gripTime=0,stun=0,slow=0,silence=0,controlGuard=0,warp=0
const pools=[],echoes=[]
const pressure=()=>wave-1+.28*(level-1)+1.3*zone
const capacity=()=>Math.min(touch?38:68,18+3*wave)
const roll=()=>preview||qa?rand():Math.random()
const pick=n=>Math.floor(roll()*n)
const palette=[0xff283e,0xd755ff,0xfefa85,0x07e0ff,0x66ff88,0x5795ff,0x36ffff,0xff9031]
const bossNames=[['Herald of Ruin','Heraldo de la Ruina'],['The Pale Regent','Regente Pálido'],['Devourer of Suns','Devorador de Soles'],['Keeper of the Rift','Guardián de la Grieta']]
function recharge(n){
 charge=Math.min(100,charge+n)
 if(secondId>=0)charge2=Math.min(100,charge2+n*.85)
}
function spawn(id,x,z,ranged=false,ready=false,giant=false,kind=-1,raised=false){
 const a=actor(id,x,z),family=species[id],k=family?0:['Po','Dipsy','LaaLaa','Tinky'].indexOf(id),p=pressure()
 if(family){
  a.prism=false;a.variant=family.ink;kind=family.skill;ranged=false
 }else variant(a,realm(zone),bodySerial,giant)
 a.k=k;a.ranged=ranged;a.boss=giant;a.age=ready?1:0;a.cd=.68+roll()
 a.intent=null;a.aniDebt=0;a.conjurations=0;a.raised=raised;a.brain=giant?1.5:1+roll()*3;a.skills=[];a.serial=0;a.focus=null
 if(a.prism&&!giant&&!raised){kind=signature(zone);a.ranged=false}
 if(giant){
  const count=Math.min(5,1+Math.floor(wave/5)),bag=arts(zone).filter(i=>i!==signature(zone))
  for(const id of arts(4))if(bag.length<count-1&&id!==signature(zone)&&!bag.includes(id))bag.push(id)
  a.skills.push(signature(zone))
  for(let n=1;n<count&&bag.length;n++)a.skills.push(bag.splice(pick(bag.length),1)[0])
  kind=a.skills[0];a.title=bossNames[pick(bossNames.length)]
 }
 a.kind=kind;shadowCoven.dress(a,kind)
 a.size=giant?Math.min(4.25,2.93+.13*zone):(raised?1.25:[1.84,1.56,1.94,1.34,2.12,1.81,1.64][bodySerial++%7])/[1.06,1.18,1.37,2.46][k]
 if(family)a.size=giant?2.9:1+.055*(bodySerial%3)
 a.group.scale.setScalar(ready?a.size:.001)
 a.max=a.hp=giant?(610+155*zone)*(1+.095*p+.0019*p*p):(family?.life??[7.7,7.05,12.2,29][k])*(1+p*(.197+.0041*p))*(raised?.61:kind===1?1.65:kind>=0?1.23:1)
 a.speed=(family?.speed??[2.64,3.51,2.5,2.03][k])*(1+.8*p/(17+p))*(raised?1.24:giant?1.51:1)
 protect(a.p,giant?1.45:.4);a.p.y=terrain(a.p)
 a.height=(family?.height??[1.06,1.18,1.37,2.46][k])*a.size
 if(family){a.brain+=id==='Seraph'?1.4:id==='Infernal'?.72:0}
 a.el.innerHTML=(family?say(...family.title):a.prism&&!a.boss&&!a.raised?say('Prism','Prisma'):kind<0?'Lv. '+wave:skillName(kind))+'<i><b></b></i>';a.el.style.display='none'
 a.el.style.color=family?'#'+family.ink.toString(16).padStart(6,'0'):kind<0?'':'#'+curses[kind][0].toString(16).padStart(6,'0')
 a.el.lastChild.firstChild.style.background=a.el.style.color
 a.model.rotation.y=PI
 // An elite's first pose is sampled from its own locomotion set, without waiting for the first AI tick.
 if(kind>=0&&!giant){
  a.mixer.stopAllAction();a.current=null
  animate(a,['Throw','Power','Attack','Run','Crawl','Idle','Run','Power'][kind])
  a.current.time=a.current.getClip().duration*[.38,.54,.46,.21,.42,.15,.64,.26][kind];a.mixer.update(0)
 }
 actors.push(a)
 if(!ready){
  const cloud=new T.Sprite(new T.SpriteMaterial({alphaMap:maps.plume,transparent:true,depthWrite:false,color:kind>=0?curses[kind][0]:0x69409f}))
  cloud.position.copy(a.p);cloud.position.y+=.65
  cloud.position.addScaledVector(hero.p.clone().sub(a.p).normalize(),.48)
  addEffect(cloud,1.42,(u,dt)=>{
   cloud.material.rotation=u*.62+a.k;cloud.material.opacity=.95*(1-u*u)
   cloud.scale.setScalar((giant?10:4.2)*(1+.61*u));cloud.position.y+=dt*.94
  })
 }
 if(giant){boss=a;tempest.spawn(a.p.clone(),curses[kind][0]);shake=.83;fxBus.play('wave')}
 else if(!ready){pulse(a.p,kind>=0?curses[kind][0]:0xae85ff,1.8,.64,kind>=0?16:5);fxBus.play('spawn')}
 return a
}
function vicinity(center,r,theta){
 const v=V()
 for(let i=0;i<10;i++){
  const a=theta+i*2.4
  protect(v.set(center.x+Math.sin(a)*r,0,center.z-Math.cos(a)*r),.68)
  if(v.distanceToSquared(center)>.57*r*r)break
 }
 v.y=terrain(v);return v
}
let dealt=0
function deploy(ready=false){
 const n=dealt++,r=ready?7.7+(n%5)*1.52:14+roll()*5
 const spot=vicinity(hero.p,r,rig.yaw+(ready&&n<6?(n-2.5)*.34:n*2.4+roll()*.45))
 const known=arts(zone),step=zone?4:6
 const kind=n===2||n===5?signature(zone):n%step===2?known[(n-2)/step%known.length]:
   roll()<Math.min(.35,.028+wave*.013)?known[pick(known.length)]:-1
 const roster=['Saurian','Infernal','Seraph'],slot=ready?[1,2,4].indexOf(n):[0,4,7].indexOf(n%10)
 const enemy=slot>=0?roster[(slot+realm(zone)+wave-1)%3]:wave>=2&&n%12===9?'Tinky':['Po','Dipsy','LaaLaa'][n%3]
 spawn(enemy,spot.x,spot.z,kind<0&&n%5===1,ready,false,kind)
 remaining--
}
function startWave(){
 const w=wave-1
 remaining=28+7*w+Math.floor(w*w/5)+2*zone;gap=.54;boss=null;dealt=0
 if(wave%5===0){
  const p=vicinity(hero.p,16,rig.yaw)
  spawn('Tinky',p.x,p.z,false,false,true);remaining--
 }
 if(wave===1)for(let i=0;i<7;i++)deploy(true)
 buildGate()
}

const relic=piece(modelName(kit))
relic.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.material.emissiveIntensity=0}})
let lastBoon=-1
function enchant(){axeColor=kit?0xffd179:0xc6dbe7}
enchant()
function summon(){
 if(mini)return
 mini=actor(hero.id,hero.p.x-1.55,hero.p.z-1);mini.group.scale.setScalar(.54);mini.cd=0;mini.swing=0
 mini.hp=mini.max=maxHp*.5;mini.revive=mini.grace=0
 mini.model.traverse(o=>{
  if(!o.isMesh)return
  const m=new T.MeshBasicMaterial({color:0x67eeff,transparent:true,opacity:.79,depthWrite:true,blending:T.NormalBlending,side:T.FrontSide})
  m.onBeforeCompile=s=>{
   s.uniforms.holoTime=rainTime
   s.vertexShader='varying vec3 holoNorm; varying float scan;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nholoNorm=normalize(normalMatrix*normal);scan=(modelMatrix*vec4(transformed,1.)).y;')
   s.fragmentShader='varying vec3 holoNorm; varying float scan; uniform float holoTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=vec3(.44,.85,1.)*(.32+1.74*pow(1.-abs(holoNorm.z),2.)+.48*smoothstep(.2,.85,sin(scan*145.-9.*holoTime)));\n#include <opaque_fragment>')
  };o.material=m;o.castShadow=false
 })
 const beacon=halo(0x26faff,2.9,.49);beacon.position.y=1;mini.group.add(beacon);pulse(mini.p,0x4fffff,2.2,.52)
}
function miniHit(n){
 if(!mini||mini.hp<=0||mini.grace>0)return
 mini.hp=Math.max(0,mini.hp-n);mini.grace=.42
 pulse(mini.p,0x57efff,mini.hp?1.15:3,.42,mini.hp?5:35)
 if(!mini.hp){mini.revive=15;mini.group.visible=false;mini.swing=0;fxBus.play('hurt')}
}
function escort(dt){
 if(!mini||over)return
 if(mini.revive>0){
  mini.revive=Math.max(0,mini.revive-dt)
  if(mini.revive>0)return
  mini.max=mini.hp=maxHp*.5;mini.group.visible=true;mini.p.copy(hero.p);mini.p.x-=1.1;mini.grace=1.1
  pulse(mini.p,0x40fcff,2.5,.64,16);fxBus.play('spawn')
 }
 mini.grace-=dt;mini.cd-=dt;mini.swing-=dt
 let nearest=null,d=Infinity
 for(const a of actors)if(a.hp>0&&a.age>.48){const n=a.p.distanceToSquared(mini.p);if(n<d){d=n;nearest=a}}
 const dir=bone.copy(nearest?nearest.p:hero.p)
 if(!nearest)dir.add(V(Math.cos(t*1.6)*2.4,0,Math.sin(t*1.6)*2.4))
 const dist=dir.distanceTo(mini.p);if(nearest)route(mini.p,nearest.p,dir);else dir.sub(mini.p).setY(0).normalize()
 if(hero.p.distanceToSquared(mini.p)>40*40){mini.p.copy(hero.p);pulse(mini.p,0x43eeff,1.68,.47);return}
 mini.model.rotation.y=Math.atan2(-dir.x,-dir.z)
 if(dist>(nearest?1.2:.15)){mini.p.addScaledVector(dir,Math.min(dist,dt*(6.3+Math.min(3,ranks[6]*.22))));if(mini.swing<=0)animate(mini,'Sprint')}
 else if(mini.swing<=0)animate(mini,'Idle')
 protect(mini.p,.27);mini.p.y=terrain(mini.p)+.07+.07*Math.sin(t*5)
 if(nearest&&dist<1.9&&mini.cd<=0){
  mini.cd=.35+.64/(1+ranks[6]*.17);mini.swing=.39;animate(mini,'Spin',.38,true)
  pulse(mini.p,0x68feff,2.45,.32,10)
  for(const a of actors)if(a.hp>0&&a.age>.48&&a.p.distanceToSquared(mini.p)<6.25)enemyDamage(a,2.2+ranks[6]*1.9+level*.35,mini.p)
 }
 mini.mixer.update(dt)
 mini.physics?.step(dt)
}
function offers(){
 const bag=[0,1,2,3,4,5,6,7],options=[]
 const magic=[ultimateId,secondId].flatMap((powerId,k)=>powerId>=0&&powerLevels[powerId]<10?[{id:8+k,tier:1,rank:powerLevels[powerId],powerId}]:[])
 if(magic.length)options.push(magic.splice(pick(magic.length),1)[0])
 if(magic.length&&roll()<.25)options.push(magic[pick(magic.length)])
 while(options.length<3){
  const id=bag.splice(pick(bag.length),1)[0],q=roll()
  options.splice(pick(options.length+1),0,{id,tier:q<.52?1:q<.79?2:q<.93?3:q<.98?4:5,rank:ranks[id]})
 }
 return options
}
function apply({id,tier}){
 if(id>=8){
  const k=id===8?ultimateId:secondId
  if(k<0||powerLevels[k]>=10)return
  powerLevels[k]++;retune=k;lastBoon=-1
  pulse(hero.p,tints[k],2.6+.45*powerLevels[k],.68,24)
 }else{
  lastBoon=id
  if(id===7){ranks[7]=Math.max(ranks[7],tier);forgeTime+=15+5*tier}
  else ranks[id]+=tier
  if(id===6)summon()
  if(id===4){maxHp+=12*tier;hp=Math.min(maxHp,hp+18+18*tier);if(mini)mini.max=maxHp*.5}
 }
 enchant(forgeTime>0);fxBus.play('chest')
}
function resetInput(){keys={};trigger=0;look=stick=null;joy.x=joy.y=0;ui.clear()}
function boon(){
 const list=offers()
 paused=choice=true;releaseMouse();resetInput();fxBus.pause(true)
 Draft.offer(lang,list,(idx)=>{Draft.close();resume();apply(list[idx])})
}
function select(){
 paused=choice=true;releaseMouse();resetInput()
 Draft.start(lang,(id,locale)=>{ultimateId=id;retune=id;enchant(false);useLanguage(locale);Draft.close();resume();fxBus.unlock();last=performance.now()},enabled=>{shaking=enabled;pv[9]=+enabled})
}
const ringGeo=new T.RingGeometry(.949,1,96).rotateX(-PI/2)
const shardGeo=new T.OctahedronGeometry(1)
function addEffect(obj,life,tick){stuff.add(obj);effects.push({obj,life,age:0,tick});tick(0,0);return obj}
function spectral(color,opacity=1){return new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})}
// Near-camera droplets, rays and shards would otherwise fill the entire frame.
function arcLight(color){
 let m=spectral(color)
 m.toneMapped=false;m.side=T.FrontSide
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=smoothstep(2.85,4.75,gl_FragCoord.w>0.0?1.0/gl_FragCoord.w:0.0);\n#include <opaque_fragment>')}
 return m
}
function pulse(where,color,radius,duration,count=12){
 let m=new T.Mesh(ringGeo,spectral(color));m.position.copy(where);m.position.y=terrain(where)+.055
 addEffect(m,duration,(s)=>{m.scale.setScalar(radius*(1-(1-s)**3));m.material.opacity=.65*(1-s)})
 let spark=halo(color,Math.min(4.6,radius*1.7),.9);spark.position.copy(where);spark.position.y=terrain(where)+.65
 addEffect(spark,duration*.75,s=>{spark.material.opacity=(radius>4?.38:.75)*(1-s)})
 if(count===0)return
 let tri=new T.InstancedMesh(shardGeo,arcLight(color),count),o=new T.Object3D(),d=Array.from({length:count},()=>[rand()*TAU,.24+rand()*.8,.06+rand()*.36,rand()+.35])
 tri.position.copy(where);tri.frustumCulled=false
 addEffect(tri,duration*1.2,s=>{for(let i=0;i<count;i++){
 const [a,r,h,w]=d[i],out=radius*r*Math.sqrt(s)
 o.position.set(Math.sin(a)*out,Math.sin(s*PI)*radius*h+.08,Math.cos(a)*out);o.rotation.set(a+5*s,a,3*s);o.scale.setScalar((1-s)*w*Math.min(.034,radius*.011));o.scale.y*=5
 o.updateMatrix();tri.setMatrixAt(i,o.matrix)
 }tri.instanceMatrix.needsUpdate=true;tri.material.opacity=1-s})
}
function bolt(groups,start,end,color,width=.015){
 let p=[]
 for(let i=0;i<=12;i++){let v=start.clone().lerp(end,i/12);if(i&&i<12)v.add(V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.78));p.push(v)}
 const curve=new T.CatmullRomCurve3(p)
 const layers=[[width,color,1],[width*3.5,0x2898ff,.32],[width*10,0x374bff,.14]]
 for(let i=0;i<(touch?2:3);i++){
  const [size,tint,power]=layers[i]
  if(!groups.has(tint))groups.set(tint,{power,shapes:[]})
  groups.get(tint).shapes.push(new T.TubeGeometry(curve,touch?18:25,size,4,false))
 }
}
function sigilTexture(){
 const c=document.createElement('canvas');c.width=c.height=1024
 const g=c.getContext('2d');g.translate(512,512)
 g.lineJoin='round';g.shadowColor='#0bbafa';g.shadowBlur=13
 for(const [r,w,ink] of [[475,7,'#4ff7ff'],[467,2,'white'],[405,4,'#3ffbff'],[384,2,'#ffc674'],[257,4,'#80e7ff']]){
  g.strokeStyle=ink;g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()
 }
 for(let i=0;i<48;i++){
  g.save();g.rotate(i*TAU/48);g.lineWidth=i%4?2:4;g.strokeStyle=i%4?'#63daff':'#ffdd88'
  g.beginPath();g.moveTo(0,460);g.lineTo(9,438);g.lineTo(0,420);g.lineTo(-9,438);g.closePath()
  if(!(i%4)){g.moveTo(0,403);g.lineTo(-108,231);g.lineTo(0,318);g.lineTo(108,231);g.closePath()}
  g.stroke();g.restore()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,gfx.capabilities.getMaxAnisotropy())
 return map
}
const sigilMap=sigilTexture()
function sigil(p){
 let m=new T.Mesh(new T.PlaneGeometry(7.6,7.6).rotateX(-PI*.5),new T.MeshBasicMaterial({map:sigilMap,transparent:true,toneMapped:false,blending:T.AdditiveBlending,depthWrite:false}))
 m.position.copy(p);m.position.y=terrain(p)+.06
 addEffect(m,1.2,s=>{m.rotation.y=1.15*s;m.scale.setScalar(.45+.58*(1-(1-s)**7));m.material.opacity=Math.min(1,s*8)*(1-s*s)*.9})
}
function supernova(){
 const p=anchor.clone(),power=casting,rank=castRank,force=(68+level*5+ranks[0]*2.5)*(1+.25*(rank-1))
 const reach=[22,20,23,24,21,25,20,21,22,24][power]*(1+.1*(rank-1))
 if(rank===10)echoes.push({p,reach,power,dmg:force*.61,time:.88})
 shake=1.16+.035*rank;shock=.52
 if(power===0){
  const targets=actors.filter(a=>a.hp>0&&a.p.distanceTo(p)<reach).sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p)).slice(0,14+2*rank)
  if(targets.length){
   const pts=[p.clone().add(V(0,1,0))]
   for(let a of targets){
    const from=pts.at(-1),to=a.p.clone().add(V(0,a.height*.58,0))
    for(let j=1;j<=10;j++)pts.push(from.clone().lerp(to,j/10).add(V(rand()-.5,rand()-.5,rand()-.5)))
   }
   const arc=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xbeffff,transparent:true}))
   addEffect(arc,.48,s=>arc.material.opacity=1-s*s)
  }
 }
 if(power===6)hp=Math.min(maxHp,hp+maxHp*(.39+.035*rank))
 if(power===3||power===4||power===5)storm={p,power,dmg:force,reach,rank,step:0,wait:.2}
 for(const a of actors)if(a.hp>0&&a.p.distanceTo(p)<reach){
  let n=force*[1.28,1,1,.53,.51,.66,1.04,1.15,1.18,1.52][power]
  if(power===1){a.burn=4+rank*.24;a.tick=.3}
  if(power===2||power===9)a.daze=(power===2?3.9:2)*(1+.046*rank)*(a.boss?.38:1)
  if(power===7)hp=Math.min(maxHp,hp+Math.min(a.hp,n)*.24)
  if(power===8&&a.hp/a.max<(a.boss?.11+.01*rank:.3+.024*rank))n=Math.max(n,a.hp)
  enemyDamage(a,n,p,true)
 }
 clearShots()
}
function resonate(dt){
 for(let j=echoes.length-1;j>=0;j--){
  const e=echoes[j]
  if((e.time-=dt)<=0){
   pulse(e.p,tints[e.power],e.reach,.92,86);tempest.slam(e.p,Math.min(8,e.reach*.22),tints[e.power]);shake=1.18;fxBus.play('wave')
   for(const a of actors)if(a.hp>0&&a.p.distanceToSquared(e.p)<e.reach*e.reach)enemyDamage(a,e.dmg,e.p,true)
   echoes.splice(j,1)
  }
 }
 if(!storm)return
 const {p,power,dmg,reach,rank}=storm
 if(power===3)for(let a of actors)if(a.hp>0&&a.p.distanceTo(p)<reach)a.p.lerp(p,1-Math.exp(-dt*(a.boss?1:4)))
 storm.wait-=dt
 if(storm.wait<=0){
  storm.wait=.244;storm.step++;shake=Math.max(shake,.34)
  for(let a of actors)if(a.hp>0&&a.age>.4&&a.p.distanceTo(p)<reach)enemyDamage(a,dmg*(power===5?.24:.19),p,true)
  if(storm.step>=5+Math.floor(rank/3))storm=null
 }
}
function enemyDamage(a,n,origin=hero.p,heavy=false){
 if(a.hp<=0)return
 a.hp-=n;fire.burst(a.p,a.variant||0xffaa49,a.boss?2.3:heavy?1.32:.78)
 if(!a.boss&&!a.intent){a.hit=.17;a.wind=0;a.v.copy(a.p).sub(origin).setY(0).normalize().multiplyScalar(heavy?10:4.6)}
 if(a.hp<=0){
  a.death=.01;a.group.visible=false;a.el.style.display="none";gore.breakApart(a,origin);fxBus.play('kill')
  kills++;xp+=a.boss?14:2;combo++;chain=3;score+=(a.boss?1500:50)*Math.min(combo,5)
  if(!ult)recharge(a.boss?32:a.raised?1.8:3.7)
  if(a===captor)release()
  if(a.boss&&!over){shake=1.3;grace=2;tempest.slam(a.p.clone(),13,curses[a.kind][0])}
 }else{
  gore.spurt(a,origin);if(!a.boss&&!a.intent)animate(a,'Hit',.22)
  if(!heavy)pulse(a.p,0xffb548,.85,.21,8)
 }
}
let pulseReady=0,queuedHits=0,chainClock=0,plunge=false,banner='',bannerTime=0
const ultDuration=castSeconds, impactLeft=castSeconds-impactTime
// Keep equipment in the animated hand, including at rest and after a portal.
let pivot=0,pivotFrom=0,pivotDelta=0
function updateStance(dt,mag){
 if(gun||wind||jumps||dash||ult||stun||plunge){pivot=0;return}
 if(mag>.05||hero.v.lengthSq()>.0064){pivot=0;return}
 if(!pivot){
  pivotFrom=hero.model.rotation.y
  const diff=-rig.yaw-pivotFrom,gap=Math.atan2(Math.sin(diff),Math.cos(diff))
  if(Math.abs(gap)<Math.PI*.4)return
  pivotDelta=Math.sign(gap)*Math.PI/2
 }
 pivot=clamp(pivot+dt/.72,0,1)
 const yaw=pivotFrom+pivotDelta*T.MathUtils.smoothstep(pivot,.12,.88)
 hero.model.rotation.y=yaw;forward.set(-Math.sin(yaw),0,-Math.cos(yaw))
 if(pivot>=1)pivot=0
}
const gate=new T.Group(),streetSet=new T.Group(),vault=piece('Vault'),supplies=[]
world.add(gate,streetSet,vault);vault.visible=false
const edgePaint=new T.MeshBasicMaterial({color:0xd69440}),railGeometry=new T.BoxGeometry(1,1,1)
const batteryShape=new T.OctahedronGeometry(.28),energy=spectral(0x29ffe7)
const gear=document.createElement('div')
gear.id='gear';gear.dataset.ui='';document.body.append(gear)
gear.style.pointerEvents='none'
const handheld=[new T.Group(),new T.Group()]
world.add(...handheld)
handheld[0].add(relic)
const fire=kindle(world,touch,handheld[0],kit),poseUmbra=fitUmbra(hero,handheld[0],kit)
// Point the camera to choose a target. Short range gets a wider assist cone.
// Targeting is independent of the movement stick, including when strafing.
const spec=ranged[modelName(kit)],held=gun?carry(hero,handheld[0],modelName(kit)):null
let trigger=0,recoil=0,lockOn=null
const reticle=document.createElement('div')
reticle.id='myc-aim';reticle.hidden=true;reticle.setAttribute('aria-hidden','true')
if(gun){reticle.style.color='#'+spec.color.toString(16);document.body.append(reticle)}
const aimSpot=V(),testPoint=V(),bearing=V()
function acquire(){
 const dir=bearing.set(Math.sin(rig.yaw),0,-Math.cos(rig.yaw))
 const range=spec.range+Math.min(8,ranks[2]*1.6),hits=[]
 let best=Infinity,lock=null
 for(const a of actors){
  if(a.hp<=0||a.age<.48)continue
  const d=groundDist(a)
  if(d>range)continue
  const dx=a.p.x-hero.p.x,dz=a.p.z-hero.p.z,dot=(dx*dir.x+dz*dir.z)/Math.max(.001,d)
  if(dot<(d<2.4?-.07:kit===3?.78:.85))continue
  const h=a.height*(a.boss?.41:.56)
  testPoint.copy(a.p);testPoint.y+=h;testPoint.project(cam)
  if(d>3&&(testPoint.z>1||testPoint.z<0||Math.abs(testPoint.x)>1.02||Math.abs(testPoint.y)>1.05))continue
  const score=.42*(1-dot)+.063*d/range+.25*Math.abs(testPoint.x)+.115*Math.abs(testPoint.y)+(a===lockOn?-.024:0)
  if(score<best){best=score;lock=a}
  hits.push(a)
 }
 lockOn=lock
 if(lock){
  aimSpot.copy(lock.p);aimSpot.y+=lock.height*(lock.boss?.41:.56)
 }else aimSpot.copy(hero.p).addScaledVector(dir,range).y+=1.13
 return hits
}
function paintAim(){
 if(!gun)return
 reticle.hidden=paused||over||cruise||!!ult||!!bind||!!warp||!!dash
 if(reticle.hidden)return
 const locked=lockOn?.hp>0
 testPoint.copy(aimSpot).project(cam)
 const valid=locked&&testPoint.z<1&&Math.abs(testPoint.x)<.99&&Math.abs(testPoint.y)<.98
 reticle.classList.toggle('locked',!!valid)
 reticle.style.left=(valid?50+testPoint.x*50:50)+'%'
 reticle.style.top=(valid?50-testPoint.y*50:50)+'%'
 reticle.style.transform='translate(-50%,-50%) scale('+(1+.48*recoil)+')'
}
function streak(start,end,color,width,duration){
 const d=end.clone().sub(start),length=d.length()
 if(length<.02)return
 const trail=new T.Mesh(new T.CylinderGeometry(width*.36,width,length,5),spectral(color))
 trail.position.lerpVectors(start,end,.5);trail.quaternion.setFromUnitVectors(up,d.normalize())
 addEffect(trail,duration,u=>{trail.material.opacity=.95*(1-u)**1.6;trail.scale.x=trail.scale.z=1-u*.82})
}
function discharge(start,hits){
 const {color,delay,hit}=spec
 pulseReady=delay/(1+Math.min(1.36,ranks[1]*.12))
 trigger=0;recoil=1
 const damage=hit*(5.1+level*1.1+ranks[0]*1.65)*(forgeTime?1.78+.32*ranks[7]:1)*(1+Math.min(.18,combo*.012))
 const end=aimSpot.clone(),dir=end.clone().sub(hero.p).setY(0).normalize()
 const mark=lockOn
 const targets=[]
 if(mark){
  targets.push(mark)
  if(kit===5){
   for(const a of actors)if(a!==mark&&a.hp>0&&a.age>.48&&a.p.distanceToSquared(mark.p)<10.24)targets.push(a)
  }else if(kit===4||kit===3){
   const nearby=hits.filter(a=>a!==mark).sort((a,b)=>groundDist(a)-groundDist(b))
   for(const a of nearby){
    const dx=a.p.x-hero.p.x,dz=a.p.z-hero.p.z
    if(dx*dir.x+dz*dir.z<=0)continue
    if(Math.abs(dx*dir.z-dz*dir.x)<(kit===3?.72+.34*groundDist(a):.83))targets.push(a)
    if(targets.length===(kit===3?6:3))break
   }
  }
 }
 const flash=halo(color,kit===3?1.15:.66);flash.position.copy(start)
 addEffect(flash,.127,u=>{flash.material.opacity=1-u;flash.scale.multiplyScalar(.91)})
 fire.burst(start,color,kit===4?.39:.81)
 if(kit===3)for(let i=-3;i<=3;i++){
  const spread=end.clone().addScaledVector(axisShot.set(-dir.z,0,dir.x),i*.095*end.distanceTo(start))
  spread.y+=Math.sin(i*5)*.46
  streak(start,spread,color,.024,.142)
 }else{
  streak(start,end,color,kit===4?.036:kit===5?.093:.022,kit===5?.25:.13)
  if(kit===5)pulse(end,color,3.16,.42,15)
 }
 fxBus.play(modelName(kit).toLowerCase())
 shake=Math.max(shake,kit===3?.3:kit===5?.25:.091)
 for(const a of targets){
  if(a!==mark&&kit===4)streak(start,a.p.clone().add(V(0,a.height*.54,0)),color,.027,.14)
  enemyDamage(a,damage*(a===mark?1:kit===3?.82:.66),hero.p,kit===3||kit===5)
 }
 if(targets.length){
  fire.burst(end,color,1.2)
  recharge(kit===4?1:kit===2?2:3.7)
  if(ranks[3]){
   let left=Math.min(6,1+ranks[3])
   for(const a of actors)if(a.hp>0&&!targets.includes(a)&&a.p.distanceToSquared(mark.p)<64&&left-->0){
    streak(end,a.p.clone().add(V(0,a.height*.5,0)),0x72fcff,.047,.19)
    enemyDamage(a,.42*damage+ranks[3]*1.3,mark.p)
   }
  }
 }
}
const axisShot=V()
function rangedGear(dt){
 const blocked=ult>0||dash>0||stun>0||bind||warp||plunge||spin>0
 const hits=acquire()
 recoil=Math.max(0,recoil-dt*6.2)
 const start=held.fit(rig.yaw,lockOn?aimSpot:null,recoil,blocked)
 if(!blocked&&pulseReady<=0&&(trigger>0||keys.attack))discharge(start,hits)
 trigger=Math.max(0,trigger-dt)
}

let ash=null
function updateGear(dt){
 bannerTime=Math.max(0,bannerTime-dt);pulseReady=Math.max(0,pulseReady-dt)
 gear.hidden=paused||over||cruise
 const label=itemName(kit)
 const sub=bannerTime?banner:frontiers.name(zone,lang)+' · '+(zone>5?'∞ '+(zone+1):(zone+1)+' / 6')
 if(gear.dataset.hud!==label+sub){gear.innerHTML=label+'<small>'+sub+'</small>';gear.dataset.hud=label+sub}
 handheld[1].visible=false
 handheld[0].visible=!over&&!cruise
 if(!handheld[0].visible)return
 if(gun){rangedGear(dt);return}
 const running=!wind&&!ult&&!plunge&&!jumps&&hero.v.lengthSq()>.32
 poseUmbra(ult?1-ult/ultDuration:-1,running,forgeTime?1.14:1,terrain(hero.p),wind>0)
}
function buildGate(){
 gate.clear();gate.position.z=-centre(zone);gate.visible=!walking
 streetSet.clear();supplies.length=0
 for(const sign of [-1,1]){
  const width=zone||realm(zone)?16:10.8
  for(let x=-width+.69;x<width;x+=1.27){
   const marker=new T.Mesh(railGeometry,edgePaint)
   marker.position.set(x,.024,sign*(zone?37:17));marker.scale.set(.79,.027,.19);gate.add(marker)
   if(!zone){const mark=marker.clone();mark.position.set(sign*17,.024,x);mark.rotation.y=PI/2;gate.add(mark)}
  }
   if(zone||realm(zone))continue
  for(let j=-1;j<=4;j++){
   const lamp=piece('Beacon');lamp.position.set(sign*10.5,.14,-centre(zone)-j*18-9);streetSet.add(lamp)
  }
  const car=piece('Taxi');car.position.set(sign*(zone?14.15:7.5),.02,-centre(zone)-19);car.rotation.y=sign*PI/2;streetSet.add(car)
 }
}
function slam(){
 plunge=false;grace=Math.max(grace,.36);shake=.61;tempest.slam(hero.p.clone(),5.7,0xffb84b);fxBus.play('wave')
 for(const a of actors)if(a.hp>0&&groundDist(a)<5.8){
  a.intent=null;a.daze=a.boss?.48:1.55;a.wind=0
  enemyDamage(a,(5.1+level*1.1+ranks[0]*1.65)*(3.6-2.4*groundDist(a)/5.8),hero.p,true)
  a.v.copy(a.p).sub(hero.p).setY(0).normalize().multiplyScalar(a.boss?2:13)
 }
}
function swing(){
 if(ult||dash||over||paused||stun||bind||warp||plunge||cruise)return
 if(jumps){pivot=0;plunge=true;spin=wind=queuedHits=0;jump=-17.5;animate(hero,'Combo',.38,true);return}
 pivot=0
 if(wind){queuedHits=Math.min(2,queuedHits+1);return}
 follow=target();let near=follow&&groundDist(follow)<(4.6+(forgeTime?1.3:0)+(follow.boss?1.35:0)+Math.min(3,.25*ranks[2]))
 if(near)forward.copy(follow.p).sub(hero.p).setY(0).normalize()
 else forward.set(Math.sin(rig.yaw),0,-Math.cos(rig.yaw))
 chainStep=chainClock?(chainStep+1)%3:0;chainClock=1.28
 atkTime=(.21+.32/(1+ranks[1]*.16))*[.88,1,1.21][chainStep];wind=atkTime;swung=false;animate(hero,['Attack','Downward','Spin'][chainStep],atkTime,true);fxBus.play('swing')
}
function strike(){
 const reach=3.35+2.9*ranks[2]/(ranks[2]+7)+(forgeTime?1.27:0);let g=new T.RingGeometry(reach*.45,reach*.54,52,1,-.98,3.36);g.rotateX(-PI*.5)
 let arc=new T.Mesh(g,spectral(combo>=2?0xff8b38:axeColor));arc.position.copy(hero.p);arc.position.y+=.9
 let ang=Math.atan2(-forward.x,-forward.z)+1.1
 addEffect(arc,.21,s=>{arc.rotation.set(.32-s*.5,ang+2*s,.12,'YXZ');arc.material.opacity=.27*(1-s);arc.scale.setScalar(.9+.55*s)})
 let touched=0,hit=null
 fire.burst(hero.p.clone().addScaledVector(forward,1.23),combo>=2?0xff8724:axeColor,1.36)
 const dmg=(1+[0,.04,.08,.13,.18][combo<2?0:combo<5?1:combo<10?2:combo<20?3:4])*(5.1+level*1.1+ranks[0]*1.65)*(forgeTime?1.78+.32*ranks[7]:1)
 for(let a of actors){
  const diff=a.p.clone().sub(hero.p).setY(0)
  if(a.hp>0&&a.age>.45&&diff.length()<reach+(a.boss?1.35:0)&&(forgeTime||chainStep===2||diff.normalize().dot(forward)>-.28)){enemyDamage(a,dmg*[1,1.45,2.25][chainStep],hero.p,chainStep===2);touched++;hit=a}
 }
 if(hit){
  fxBus.play(Math.random()<.5?'axe1':'axe2')
  if(forgeTime)pulse(hero.p,0xff7328,reach,.3,22)
  if(ranks[3]){
   let limit=Math.min(6,1+ranks[3])
   const pts=[]
   for(const e of actors)if(e!==hit&&e.hp>0&&e.age>.48&&hit.p.distanceTo(e.p)<8&&limit-->0){
    let u=hit.p.clone().add(V(0,.8,0)),v=e.p.clone().add(V(0,1,0));pts.push(u)
    for(let j=1;j<9;j++)pts.push(u.clone().lerp(v,j/9).add(V(rand()-.5,rand()-.5,rand()-.5)))
    pts.push(v);enemyDamage(e,.42*dmg+ranks[3]*1.3,hit.p);hit=e
   }
   if(pts.length){let arc=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x72fcff,transparent:true}));addEffect(arc,.23,s=>arc.material.opacity=1-s)}
  }
 }
 recharge(touched?3:.4);shake=Math.max(shake,touched?.18:.04)
}
let ragdoll=null
function damage(n){
 if(grace>0||ult||over||warp)return
 hp=Math.max(0,hp-n*(.42+.58/(1+.11*ranks[4])));gore.spurt(hero,hero.p);grace=1;shake=.44;fxBus.play('hurt');pulse(hero.p,0xea3273,1.4,.38)
 if(!hp){over=true;bind=0;captor=null;hero.death=0;releaseMouse();resetInput()
  wind=spin=0;plunge=false;jumpPivot.rotation.y=0
  animate(hero,'Death',1.28,true)}
}
function input(name,on){
 if(!on){keys[name]=false;return}
 fxBus.unlock()
 if(name==='zoomIn'||name==='zoomOut'){rig.zoomBy(name==='zoomIn'?-.15:.15);return}
 if(name==='shake'){adjust(9);return}
 if(name==='sound'){adjust(-2);return}
 if(name==='ride'||(name==='pause'&&cruise)){if(!zone&&!realm(zone)&&!walking&&!paused&&!over&&!choice&&!bind&&!stun&&!warp&&!ult&&!jumps)toggleRide();return}
 if(cruise)return
 if(name==='pause'&&!over&&!choice){paused?resume():panel('pause');return}
 if(paused||over||bind||stun||warp)return
 keys[name]=true
 if(name==='attack'){if(gun)trigger=.14;else swing()}
 if(name==='jump'&&!plunge&&!dash&&!ult&&jumps<2){
  jumps++;jump=jumps===1?6.86:6.54
  if(jumps===2){
   spin=.52
   pulse(hero.p.clone(),0x65edff,1.82,.36,16)
  }
  if(!wind)animate(hero,'Jump',jumps===2?.63:.70,true)
  fxBus.play('jump')
 }
 if(name==='dash'&&cd<=0&&!ult&&stamina>=15){wind=0;follow=null;dash=.19;cd=.59+.93/(1+.17*ranks[5]);stamina-=15;grace=Math.max(grace,.36);dashVec.copy(axis.length()>.1?axis:forward);fxBus.play('dash');animate(hero,'Dash',.23);pulse(hero.p,0x65ebff,1.5,.3)}
 if((name==='ult'||name==='ult2')&&!ult&&!silence){
  const other=name==='ult2'
  if(other?(secondId<0||charge2<100):charge<100)return
  pivot=0
  casting=other?secondId:ultimateId;castRank=powerLevels[casting];retune=casting;lastBoon=-1;enchant(forgeTime>0)
  anchor.copy(hero.p).setY(terrain(hero.p));hero.v.setScalar(0)
  flash.style.background='radial-gradient(ellipse at 50% 62%,white,#'+tints[casting].toString(16).padStart(6,'0')+' 45%,transparent)'
  if(other)charge2=0;else charge=0
  ult=ultDuration;grace=ultDuration;wind=dash=0;animate(hero,'Ultimate',ultDuration,true)
 }

}
let captured=false
function playing(){return !paused&&!over&&!choice&&!cruise}
function captureMouse(){
 if(!playing()||qa||preview||touch||document.pointerLockElement||!canvas.requestPointerLock)return
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function releaseMouse(){if(document.pointerLockElement===canvas)document.exitPointerLock()}
document.addEventListener('pointerlockchange',()=>{
 const was=captured
 captured=document.pointerLockElement===canvas
 if(captured&&!playing())releaseMouse()
 if(was&&!captured&&playing())panel('pause')
})
addEventListener('mousemove',e=>{
 if(playing()&&document.pointerLockElement===canvas)rig.orbit(e.movementX,e.movementY)
})
function resume(){resetInput();paused=choice=false;menu.hidden=true;fxBus.pause(false);captureMouse()}
function panel(kind){
 paused=true;releaseMouse();fxBus.pause(true);resetInput();menu.hidden=false
 let html='<small>MYC · WHACK A TUB　 /　 '+say('WAVE','OLEADA')+' '+wave+'</small>', buttons=[]
 if(kind==='over'){html+='<h2>'+say('Fallen','Derrota')+'</h2><p>'+kills+' '+say('defeated','bajas')+'　 ·　 '+score+' pts</p>';buttons.push([say('Retry','Reintentar'),()=>location.reload()])}
 else {html+='<h2>'+say('Paused','En pausa')+'</h2><p>'+(touch?say('Move with your left thumb. Drag on the right to look, even while holding Attack. Use + and − to zoom. Tap jump twice to double jump. Tap repeatedly to escape.','Muévete con el pulgar izquierdo. Arrastra a la derecha para mirar, incluso sobre el botón de ataque. Usa + y − para el zoom. Toca salto dos veces para el doble salto. Toca varias veces para liberarte.'):say('Move with WASD. Move the mouse to look. Hold Ctrl to walk. Click to attack. Hold Shift to sprint. Space twice to double jump. Click or press F in midair. E to dash, Q and X for ultimates. Tap rapidly or press Space repeatedly to escape. V for a city ride. Scroll or press + / − to zoom. K toggles camera shake.','Muévete con WASD. Mueve el ratón para mirar. Mantén Ctrl para caminar. Clic para atacar. Mayús para correr. Pulsa Espacio dos veces para el doble salto. Ataca en el aire con clic o F. E para esquivar y Q o X para tus definitivas. Pulsa Espacio o toca repetidamente para liberarte. V para pasear por la ciudad. Usa la rueda o + / − para el zoom. K activa o desactiva la vibración.'))+(gun?' '+say('Hold attack to keep firing.','Mantén pulsado el ataque para seguir disparando.'):'')+'</p>';buttons=[[say('Resume','Continuar'),resume],[lang==='es'?'English':'Español',()=>{lang=lang==='es'?'en':'es';panel('pause')}]]}
 if(kind==='pause')buttons.push([say('Credits','Créditos'),()=>panel('credits')])
 if(kind==='credits'){
  html='<small>MYC · WHACK A TUB　 /　 '+say('CITY','CIUDAD')+'</small><h2>'+say('Credits','Créditos')+'</h2>'+
   '<p>Mixamo · CH02, Megan, Remy · Idle / Standing Idle</p>'+
   '<p><a href="https://sketchfab.com/3d-models/retro-cyberpunk-vending-machine-f87c57bf1b0743f78966fb1e535940a7" rel="noopener noreferrer" target="_blank">Retro cyberpunk vending machine</a> · franklin clodfelter<br>'+
   '<a href="https://sketchfab.com/3d-models/cyberpunk-noodle-kiosk-environment-prop-443d2448daf441ffa7cfdcce8169610e" rel="noopener noreferrer" target="_blank">Cyberpunk Noodle Kiosk</a> · Marina Belov<br>'+
   'Sketchfab · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · '+
   say('Adapted geometry, materials and scale.','Geometría, materiales y escala adaptados.')+'</p>'
  buttons=[[say('Back','Volver'),()=>panel('pause')]]
 }
 menu.innerHTML=html+'<nav></nav>';for(let [label,fn] of buttons){let b=document.createElement('button');b.textContent=label;b.onclick=()=>{fn();if(choice)resume()};menu.lastElementChild.append(b)}
}

const bindings={Equal:'zoomIn',Minus:'zoomOut',NumpadAdd:'zoomIn',NumpadSubtract:'zoomOut',KeyK:'shake',KeyV:'ride',ShiftLeft:'sprint',ShiftRight:'sprint',Space:'jump',KeyQ:'ult',KeyX:'ult2',KeyE:'dash',KeyF:'attack',KeyM:'sound',KeyP:'pause',Escape:'pause'}
addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='F3'){e.preventDefault();perf=!perf;return}
 if(choice)return
 if(bindings[e.code]){e.preventDefault();input(bindings[e.code],true)}else keys[e.code]=true
})
addEventListener('keyup',e=>{keys[bindings[e.code]||e.code]=false})
addEventListener('contextmenu',e=>e.preventDefault())
addEventListener('wheel',e=>{if(!paused&&!over&&!cruise){e.preventDefault();rig.zoomBy(clamp(e.deltaY*(e.deltaMode?.026:.00135),-.21,.21))}},{passive:false})
addEventListener('pointerdown',e=>{
 if(e.target.closest('[data-ui]')||paused||over)return
 fxBus.unlock()
 if(e.pointerType==='touch'){
  touch=true;document.documentElement.classList.add('myc-touch')
  // Assign a role once, even if a thumb crosses the screen or moves over the HUD.
  const left=e.clientX<innerWidth*.42&&e.clientY>innerHeight*.32
  if(left?!!stick:!!look||cruise)return
  const contact={x:e.clientX,y:e.clientY,id:e.pointerId}
  if(left){stick=contact;ui.stick(stick.x,stick.y,0,0,true)}
  else look=contact
  if(e.isTrusted&&canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId)}catch{}
  return
 }
 if(cruise)return
 if(e.button===2){input('dash',true);return}
 if(e.button===0){captureMouse();input('attack',true)}
})
// The attack control owns pointer capture. Its movement still drives the orbit.
ui.buttons.attack.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&playing()&&!look&&e.button===0)look={id:e.pointerId,x:e.clientX,y:e.clientY}
})
ui.buttons.attack.addEventListener('lostpointercapture',endDrag)
addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'&&playing()&&!document.pointerLockElement){
  rig.orbit(e.movementX||0,e.movementY||0);return
 }
 if(stick?.id===e.pointerId){let dx=e.clientX-stick.x,dy=e.clientY-stick.y,n=Math.max(1,Math.hypot(dx,dy)/47);joy.x=dx/n/47;joy.y=-dy/n/47;ui.stick(stick.x,stick.y,dx/n,dy/n,true)}
 if(look?.id===e.pointerId&&!paused){let dx=e.clientX-look.x,dy=e.clientY-look.y;rig.orbit(dx,dy);look.x=e.clientX;look.y=e.clientY}
})
function endDrag(e){
 if(e.pointerType==='mouse'&&(e.button===0||e.type==='pointercancel'))keys.attack=false
 if(look?.id===e.pointerId){look=null}
 if(stick?.id===e.pointerId){joy.x=joy.y=0;stick=null;ui.stick(0,0,0,0,false)}
}
addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag)
addEventListener('blur',()=>{keys={};stick=look=null;joy.x=joy.y=0;ui.stick(0,0,0,0,false);if(!qa&&!preview&&!paused&&!over&&cover.hidden){if(cruise)toggleRide();panel('pause')}})
// Phase is measured in completed strides, never in wall time.
const cycleLengths={Walk:1.42,Run:2.232,Forward:1.426,Back:1.327,StrafeL:1.222,StrafeR:1.415}
let phase=0,running=false,legOverlay=null
const lower=new Map()
for(const name in cycleLengths){
 const action=hero.actions[name],clip=action.getClip()
 const sample=[]
 for(const track of clip.tracks){
  const [id,prop]=track.name.split('.')
  if(!/^(pelvis|Hips|thigh_[lr]|calf_[lr]|ball_[lr]|foot_[lr]|(Left|Right)(UpperLeg|LowerLeg|Foot))$/.test(id))continue
  sample.push([hero.model.getObjectByName(id)[prop],track.createInterpolant()])
 }
 lower.set(action,sample)
}
function applyLegs(){
 const time=phase*legOverlay.getClip().duration
 for(const [channel,curve] of lower.get(legOverlay))channel.fromArray(curve.evaluate(time))
}
function locomotion(dt,mag,dx,dz,strafe,back){
 legOverlay=null
 if(plunge||ult||dash)return
 if(jumps){
  if(!wind&&hero.current!==hero.actions.Jump)animate(hero,'Jump',.34,true)
  if(!wind){
   const take=hero.current
   take.setEffectiveTimeScale(0)
   take.time=take.getClip().duration*clamp(.5-.5*jump/(jumps===1?6.86:6.54),0,.999)
  }
  return
 }
 if(!wind&&(mag>.06||gun)){
  if(gun)forward.set(Math.sin(rig.yaw),0,-Math.cos(rig.yaw))
  else if(strafe)forward.set(axis.z,0,-axis.x).multiplyScalar(axis.x*Math.cos(rig.yaw)+axis.z*Math.sin(rig.yaw)<0?-1:1)
  else forward.copy(axis).multiplyScalar(back?-1:1)
 }
 const distance=Math.hypot(dx,dz),speed=distance/Math.max(.0001,dt)
 if(speed<.08||speed>16.5){
   if(!wind){
     if(pivot){
      const left=pivotDelta>0
      animate(hero,left?'CombatL':'CombatR')
      hero.current.setEffectiveTimeScale(0);hero.current.time=pivot*hero.current.getClip().duration
     }else animate(hero,'Ready')
     phase=0
   }
   return
 }
 const y=hero.model.rotation.y,c=Math.cos(y),s=Math.sin(y),along=(-s*dx-c*dz)/distance
 running=speed>(running?2.33:2.85)
 const clip=Math.abs(along)<.58?(dx*c-dz*s<0?'StrafeL':'StrafeR'):along<0?'Back':running?'Run':'Forward'
 phase=(phase+distance/cycleLengths[clip])%1
 if(wind)legOverlay=hero.actions[clip]
 else animate(hero,clip)
 for(const action of lower.keys()){
  if(action===hero.current||action.isScheduled()){
   action.time=phase*action.getClip().duration
   action.setEffectiveTimeScale(0)
  }
 }
}
function release(){
 if(captor?.hp>0){
  captor.daze=1.4;captor.v.copy(captor.p).sub(hero.p).setY(0).normalize().multiplyScalar(19)
  pulse(hero.p,0xff8afc,2.6,.38,16)
 }
 bind=bindMax=0;captor=null;grace=Math.max(grace,.72);controlGuard=3.6
}
function escapePress(e){
 if(!bind||over||paused||cruise)return
 if(e.type==='keydown'&&!['Space','KeyF','Enter'].includes(e.code))return
 e.preventDefault();e.stopImmediatePropagation()
 if(e.repeat)return
 shake=.16;fxBus.play('hit')
 if(--bind<=0)release()
}
addEventListener('pointerdown',escapePress,true)
addEventListener('keydown',escapePress,true)
function updateStatus(dt){
 stun=Math.max(0,stun-dt);slow=Math.max(0,slow-dt);silence=Math.max(0,silence-dt);controlGuard=Math.max(0,controlGuard-dt)
 if(bind&&!over){
  if(!captor||captor.hp<=0){release();return}
  gripTime-=dt
  if(gripTime<0){gripTime=.96;damage(5+.28*pressure())}
 }
 for(let i=pools.length-1;i>=0;i--){
  let h=pools[i]
  if((h.life-=dt)<=0){pools.splice(i,1);continue}
  if((h.tick-=dt)<=0){
   h.tick=.48
   if(hero.p.distanceToSquared(h.p)<h.r*h.r&&hero.p.y<terrain(hero.p)+.6)damage(h.n)
   if(mini?.hp>0&&mini.p.distanceToSquared(h.p)<h.r*h.r)miniHit(h.n)
   pulse(h.p,0xff4a1a,h.r,.45,7)
  }
 }
}
const radii=[2.15,3,2.65,2.13,1.55,3.8,2.82,3.22,4.6]
function prepare(a,skill,victim){
 const boss=a.boss,r=radii[skill]*(boss?1.53:1),life=skill===8?1.2:boss?1.09:skill===4?.85:.91
 const focus=skill===1?a.p:victim.p
 const at=focus.clone().setY(terrain(focus))
 if(skill===3||skill===4)protect(at,a.boss?1.45:.38)
 const points=[at]
 if(skill===0||skill===6){
  const n=boss?5:skill===0?2:1
  for(let j=1;j<n;j++)points.push(vicinity(at,1.8*r,j*2.4+a.age))
 }
 const ink=curses[skill]?.[0]??0xff3c46
 a.intent={skill,life,elapsed:0,r,points,ink,from:a.p.clone(),victim}
 a.wind=0;a.v.setScalar(0)
 for(const pt of points)shadowCoven.mark(pt,r,ink,life)
 if(boss){
  tempest.warn(at.clone(),r,ink,life)
  if(skill<8&&skill!==a.kind){a.kind=skill;shadowCoven.dress(a,skill)}
 }
 animate(a,boss?'Power':['Throw','Power','Attack','Attack','Crawl','Throw','Attack','Power'][skill],life,true)
}
function lightning(p,ink){
 const high=p.clone();high.y+=17
 const segments=new Map()
 bolt(segments,high,p,ink,.055)
 for(let [color,{power,shapes}] of segments){
  const beam=new T.Mesh(shapes[0],arcLight(color))
  addEffect(beam,.38,s=>{beam.material.opacity=(1-s)**2*power})
 }
}
function castEnemy(a,dt){
 const move=a.intent,{skill,life,r,points,ink,from,victim}=move
 const amt=Math.min(1,(move.elapsed+=dt)/life),p=points[0],b=a.boss
 if(skill===3||skill===4){
  const f=T.MathUtils.smoothstep(amt,skill===3?.26:.46,1)
  a.p.lerpVectors(from,p,f);a.p.y=terrain(a.p)+Math.sin(PI*f)*(skill===3?(b?6.8:3.9):1.15)
  a.shadow.position.y=(terrain(a.p)-a.p.y+.016)/a.size
  if(idx%4===0&&f>0){const e=halo(ink,b?4:1.5);e.position.copy(a.p).y+=a.height*.52;addEffect(e,.32,s=>e.material.opacity=.68*(1-s))}
 }
 if(amt<1)return
 if(a.prism&&!a.boss&&!a.raised){
  const palette=arts(zone).filter(k=>k!==1&&k!==4&&k!==skill)
  a.kind=palette[a.serial++%palette.length]??0
  shadowCoven.dress(a,a.kind)
 }
 a.shadow.position.y=.013;a.intent=null
 a.brain=b?Math.max(.78,1.93-zone*.085)+roll()*.5:(skill===1?10:4.7)+roll()*2.3
 a.cd=b?1.27:.92
 if(skill===1){
  a.conjurations++
  for(let j=0;j<(b?9:5)&&actors.length<capacity()+6;j++){
   const q=vicinity(p,3.6,2.4*j)
   spawn(j%2?'Po':'Dipsy',q.x,q.z,false,false,false,-1,true)
  }
  pulse(p,ink,r*1.45,.72,26);fxBus.play('spawn');return
 }
 const n=(b?18:9)+pressure()*(b?1.16:.61)
 for(const pt of points){
  if(skill===0)lightning(pt,ink)
  if(skill===6){
   const life=b?5.4:3.7
   pools.push({p:pt,r,n:n*.65,life,tick:.44});shadowCoven.mark(pt,r,ink,life,true)
  }
  pulse(pt,ink,r,.48,b?33:14)
  fire.burst(pt,ink,b?5:1.9);if(b)tempest.slam(pt.clone(),r,ink)
  const ground=skill===3||skill===8||skill===6||skill===2
  if(mini?.hp>0&&mini.p.distanceToSquared(pt)<r*r)miniHit(n)
  if(hero.p.distanceToSquared(pt)>r*r||ground&&hero.p.y>terrain(hero.p)+.83||grace>0||ult||dash||over)continue
  if(skill===2&&controlGuard<=0&&!bind){stun=b?1.18:.82;controlGuard=3.4;wind=0;hero.v.setScalar(0)}
  if(skill===4&&controlGuard<=0&&!bind&&victim===hero){
   bind=bindMax=10;captor=a;gripTime=1.3;hero.v.setScalar(0);stun=wind=0;resetInput()
  }
  if(skill===5)slow=Math.max(slow,b?4.4:2.9)
  if(skill===7)silence=Math.max(silence,b?4.7:3.1)
  damage(n*[1.22,0,.63,1.34,.54,.64,.65,.67,1.45][skill])
 }
 if(b||skill===3){shake=Math.max(shake,b?.94:.32);fxBus.play('hit')}
}
function advanceFoe(a,dt){
 a.age+=dt;a.cd-=dt;a.brain-=dt;a.hit-=dt
 a.aniDebt+=dt
 if(a.boss||a.intent||a.p.distanceToSquared(hero.p)<100||a.aniDebt>=(touch?.062:.042)){a.mixer.update(a.aniDebt);a.aniDebt=0}
 a.p.addScaledVector(a.v,dt);a.v.multiplyScalar(Math.exp(-dt*11));a.p.y=terrain(a.p)
 a.group.scale.setScalar(a.size*T.MathUtils.smoothstep(a.age,0,a.boss?.92:.48))
 if(a.age<(a.boss?.93:.5)||over)return
 if(a.burn>0){a.burn-=dt;a.tick-=dt;if(a.tick<=0){a.tick=.5;enemyDamage(a,8+level,anchor,true);if(a.hp<=0)return}}
 if(captor===a&&bind){
  a.p.copy(hero.p).addScaledVector(forward,a.boss?1.2:.43);a.p.y+=a.boss?0:.47
  a.model.rotation.y=hero.model.rotation.y+PI;animate(a,'Attack');return
 }
 if((a.daze-=dt)>0&&!a.intent)return
 if(a.intent){castEnemy(a,dt);return}
 if(a.hit>0)return
 const dh=hero.p.distanceToSquared(a.p)
 const focus=mini?.hp>0&&mini.p.distanceToSquared(a.p)<Math.min(115,dh*(a.boss?.36:.91))?mini:hero
 const victim=a.wind>0&&a.focus?.hp>0?a.focus:a.wind>0&&a.focus===hero?hero:focus
 const dist=Math.hypot(victim.p.x-a.p.x,victim.p.z-a.p.z)
 const chase=route(a.p,victim.p,axisFoe)
 a.model.rotation.y=Math.atan2(-chase.x,-chase.z)
 if(a.boss){
  if(dh>55*55){a.p.copy(vicinity(hero.p,22,rig.yaw));a.age=0;tempest.spawn(a.p.clone(),curses[a.kind][0]);return}
  if(a.brain<=0&&dist<19){
   const j=a.serial++%(a.skills.length+1)
   const skill=j===a.skills.length?8:a.skills[j]
   prepare(a,skill,skill===4?hero:victim);return
  }
  if(dist>3.1){a.p.addScaledVector(chase,a.speed*dt);animate(a,'Run')}else animate(a,'Idle')
  return
 }
 if(a.wind>0){
  a.wind-=dt
  if(a.wind<=0){
   if(a.fire){
    const obj=new T.Mesh(shardGeo,new T.MeshStandardMaterial({color:0xf75586,roughness:.18}));obj.scale.setScalar(.24);stuff.add(obj)
    shots.push({obj,start:a.p.clone().add(V(0,1,0)),end:a.aim,age:0});fxBus.play('shot');a.cd=3.1
   }else{
    if(dist<1.97&&victim.p.y<terrain(victim.p)+.93){
     const hit=(a.raised?6.4:9)+.73*pressure()
     if(victim===hero)damage(hit);else miniHit(hit)
    }
    a.cd=1.15
   }
  }
 }else if(a.kind>=0&&a.brain<=0&&(a.kind!==1||a.conjurations<2)&&dist<16&&(a.kind!==4||dh<175)&&(![3,4].includes(a.kind)||dist>1.9)){
  prepare(a,a.kind,a.kind===4?hero:victim)
 }else if(a.cd<0&&(dist<1.37||a.ranged&&dist<13)){
  a.focus=victim;a.fire=dist>2.8;a.aim=victim.p.clone().setY(terrain(victim.p)+.04);a.wind=a.fire?.76:.49
  animate(a,a.fire?'Throw':'Attack',a.wind,true)
  if(a.fire)shadowCoven.mark(a.aim,1.34,0xff4475,1.58)
 }else if(a.id==='Seraph'&&dist>3.6&&dist<10){
  // Orbit at mid range until the next storm, yielding room for the leap.
  a.p.x+=chase.z*dt*1.55;a.p.z-=chase.x*dt*1.55;animate(a,'Power')
 }else if(dist>1.16&&(!a.ranged||dist>9)){
  a.p.addScaledVector(chase,a.speed*dt)
  const style=a.kind===4?'Crawl':a.kind===1||a.kind===7?'Walk':'Run'
  animate(a,style)
  if(a.current)a.current.setEffectiveTimeScale(style==='Walk'?1.37:style==='Crawl'?1.55:a.kind===3?1.28:1)
 }else animate(a,a.kind===1||a.kind===7?'Power':'Idle')
 for(const b of actors)if(a!==b&&b.hp>0){
  const dx=a.p.x-b.p.x,dz=a.p.z-b.p.z,d=dx*dx+dz*dz
  if(d>0&&d<(b.boss?5.76:1.17)){
   const push=dt*2.23/Math.sqrt(d);a.p.x+=dx*push;a.p.z+=dz*push
  }
 }
 if(dh>65*65&&!a.intent){a.p.copy(vicinity(hero.p,23,roll()*TAU));a.age=0;a.wind=0;flashSpawn(a)}
}
function flashSpawn(a){pulse(a.p,curses[a.kind]?.[0]??0x9271fc,1.45,.54,4)}
const axisFoe=V()
function destroyEffect(e){
 e.obj.removeFromParent()
 if((e.obj.isMesh||e.obj.isLine)&&![ringGeo,shardGeo].includes(e.obj.geometry))e.obj.geometry.dispose()
 if(e.obj.isInstancedMesh)e.obj.dispose()
 e.obj.material.dispose()
}
function clearShots(){
 for(const s of shots){s.obj.removeFromParent();s.obj.material.dispose()}
 shots.length=0
}
function completeWave(){
 if(wave%10===0){beginWalk();return}
 warp=0;wave++;startWave()
}
function beginWalk(){
 warp=0;walking=true;boss=follow=captor=storm=null
 gate.visible=false;vault.visible=true;vault.position.copy(hero.p).add(V(0,.15,-3));protect(vault.position,1)
 if(!qa&&!preview){profile.chests++;if(zone%6===5)profile.cleared|=1<<profile.map;persist()}
 banner=zone%6===5?say('CITY CLEAR','CIUDAD LIBERADA'):say('CHEST +1','COFRE +1');bannerTime=4
 wind=bind=bindMax=slow=stun=silence=controlGuard=shock=shake=0
 for(const a of actors)free(a)
 actors.length=echoes.length=pools.length=remaining=0
 clearShots();gore.clear();tempest.clear();shadowCoven.clear()
 for(const e of effects)destroyEffect(e)
 effects.length=0
 frontiers.guide(zone,true)
}
function arrive(z){
 walking=false;zone=z;wave=zone*10+1;gate.visible=true;vault.visible=false
 frontiers.guide(zone,false)
 frontiers.enter(zone)
 grace=2.3;hp=Math.min(maxHp,hp+maxHp*.24)
 fxBus.play('wave');needsRefresh=true
}
function chooseZone(){
 arrive(zone+1)
 hero.p.set(0,0,-centre(zone));hero.v.set(0,0,0);jump=dash=jumps=spin=0
 if(mini)mini.p.copy(hero.p).x-=1.4
 paused=choice=true;releaseMouse();resetInput();fxBus.pause(true)
 Draft.start(lang,(id,locale)=>{
  if(id===ultimateId)return
  secondId=id;charge2=100;retune=id;lastBoon=-1;enchant(forgeTime>0)
  useLanguage(locale);Draft.close();resume();fxBus.unlock();last=performance.now()
  startWave();pulse(hero.p,tints[id],4.6,.77,30)
 },enabled=>{shaking=enabled;pv[9]=+enabled},{primary:ultimateId,secondary:secondId,levels:powerLevels,zoneName:l=>frontiers.name(zone,l)})
}
function progressLevels(){
 while(xp>=12+level*4){
  xp-=12+level*4;level++
  if(level<=15||(level-15)%2===0)queued++
 }
}


function simulate(dt){
 t+=dt;let priorUlt=ult;ult=Math.max(0,ult-dt);shock=Math.max(0,shock-dt)
 shake=Math.max(0,shake-dt*2);grace-=dt;dash=Math.max(0,dash-dt);cd=Math.max(0,cd-dt);chain-=dt
 if(chain<=0)combo=0
 if(warp>0&&!over){warp=Math.max(.001,warp-dt);if(warp<=.001&&!ult)completeWave()}
 shadowCoven.tick(dt);updateStatus(dt)
 if(priorUlt>impactLeft+.45&&ult<=impactLeft+.45){
   fire.burst(anchor,tints[casting],10+castRank*.45);tempest.cast(casting,anchor.clone(),castRank,1+.10*(castRank-1));sigil(hero.p);pulse(hero.p,tints[casting],2.65+castRank*.3,.45)
 }
 if(priorUlt>impactLeft&&ult<=impactLeft){fxBus.play('ult');supernova()}
 tempest.tick(dt);gore.tick(dt);resonate(dt);escort(dt)
 if(forgeTime>0){forgeTime=Math.max(0,forgeTime-dt);if(!forgeTime){ranks[7]=0;enchant(false)}}
 if(over){
  hero.death+=dt
  if(hero.death>=2.48&&!paused)panel('over')
 }
 if(qa){
   keys.KeyW=t<2.75||t>4.75&&t<6;keys.KeyD=t>=2.75&&t<=4.75;keys.sprint=t>.8&&t<2.6
   if(t-dt<.85&&t>=.85)input('jump',true)
   if(t-dt<1.8&&t>=1.8)input('dash',true)
   if(t>2.25&&t<5.45)rig.orbit(180*dt,0)
   if(t-dt<4.4&&t>=4.4){charge=100;input('ult',true)}
 }
 const mx=+!!(keys.KeyD||keys.ArrowRight)-!!(keys.KeyA||keys.ArrowLeft)+joy.x,
 mz=+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown)+joy.y
 let mag=Math.min(1,Math.hypot(mx,mz)),cs=Math.cos(rig.yaw),sn=Math.sin(rig.yaw)
 axis.set(cs*mx+sn*mz,0,sn*mx-cs*mz).normalize()
 if(bind||stun||warp){mag=0;axis.setScalar(0);hero.v.setScalar(0)}
 sprint=(keys.sprint||Math.hypot(joy.x,joy.y)>.96)&&stamina>1&&mag>.3
 stamina=clamp(stamina+dt*(sprint&&!walking?-14:17),0,100)
 if(!over){
 if(gun&&!dash&&!ult&&!spin)forward.set(Math.sin(rig.yaw),0,-Math.cos(rig.yaw))
 if(wind>0){wind=Math.max(0,wind-dt);if(wind<=atkTime*(1-[29/57,.49,59/164][chainStep])&&!swung){swung=true;strike()}}
 const n=Math.hypot(mx,mz)||1
 updateStance(dt,mag)
 const strafe=!sprint&&Math.abs(mz/n)<.4,back=!sprint&&mz/n<-.58
 const gold=hero.id==='Aureo'
 if(!sprint&&(keys.ControlLeft||keys.ControlRight))mag*=.31
 const base=strafe?1.76:back?2.16:sprint?6.71:5.002
 const speed=Math.min(hp<=maxHp*.3?(gold?2.38:3.85):11,base*(1+.33*ranks[5]/(ranks[5]+4)))*mag*(slow?.51:1)*(ult?0:wind?.63:1)
 const x0=hero.p.x,z0=hero.p.z
 if(dash)hero.v.copy(dashVec).multiplyScalar(21.1)
 else hero.v.lerp(bone.copy(axis).multiplyScalar(speed),1-Math.exp(-dt*18))
 hero.p.addScaledVector(hero.v,dt)
 protect(hero.p)
 const floor=terrain(hero.p)
 if(jumps||hero.p.y>floor+.165){
  jump-=19.6*dt;hero.p.y=Math.max(floor,hero.p.y+jump*dt)
  if(hero.p.y===floor){jump=jumps=spin=0;if(plunge)slam()}
 }else hero.p.y=floor
 spin=Math.max(0,spin-dt)
 jumpPivot.rotation.y=-TAU*T.MathUtils.smoothstep(spin,0,.52)
 if(walking&&Math.hypot(hero.p.x,hero.p.z+centre(zone)+(zone?18.5:10.8))<=1.55&&!ult){
  chooseZone();return
 }
 hero.shadow.position.y=.013+floor-hero.p.y
 hero.shadow.material.opacity=clamp(.95-(hero.p.y-floor)*.35,.12,.95)
 chainClock=Math.max(0,chainClock-dt)
 if(queuedHits&&!wind&&!dash&&!ult&&!jumps){queuedHits--;swing()}
 locomotion(dt,mag,hero.p.x-x0,hero.p.z-z0,strafe,back)
 let facing=Math.atan2(-forward.x,-forward.z)-hero.model.rotation.y
 hero.model.rotation.y+=Math.atan2(Math.sin(facing),Math.cos(facing))*(1-Math.exp(-dt*(gold?14:18)))
 if(remaining>0&&actors.length<capacity()&&(gap-=dt)<=0){
  for(let count=0;count<Math.min(6,2+Math.floor(wave/4))&&remaining>0&&actors.length<capacity();count++)deploy()
  gap=Math.max(.28,.79/(1+.052*wave))
 }
 }
 ragdoll?.reset()
 held?.reset()
 hero.mixer.update(dt)
 if(!over&&legOverlay)applyLegs()
 if(over&&hero.death>=.34){
  ragdoll??=fallingBody(hero,terrain,hero.v,forward)
  ragdoll.step(dt,T.MathUtils.smoothstep(hero.death,.34,.78))
 }
 hero.cloth?.step(dt)
 hero.physics?.step(dt)
 updateGear(dt)
 if(over&&hero.death>.64){
  ash??=disperse(hero,world,touch)
  ash(hero.death-.64)
 }
 fire.tick(dt,t,combo,chain,!over&&!cruise&&!gun,wind>0||plunge||ult>1.35&&ult<2.1,-centre(zone),realm(zone))
 for(const {joint,decal} of hero.shadow.userData.soles){
   joint.getWorldPosition(bone)
   const groundY=terrain(bone)
   decal.material.opacity=(over?0:1)*clamp(1.55-(bone.y-groundY)*3.2,0,.92)
   decal.position.set(bone.x-hero.p.x,groundY+.015-hero.p.y,bone.z-hero.p.z)
 }
 for(let i=actors.length-1;i>=0;i--){
  const a=actors[i]
  if(a.hp<=0){if(a===boss)boss=null;free(a);actors.splice(i,1);continue}
  if(!warp)advanceFoe(a,dt)
  protect(a.p,a.boss?1.42:.38)
  if(!a.intent&&a!==captor)a.p.y=terrain(a.p)
 }
 for(let i=shots.length-1;i>=0;i--){
   let s=shots[i];s.age+=dt;let f=clamp(s.age/.82,0,1)
   s.obj.position.lerpVectors(s.start,s.end,f);s.obj.position.y+=8*f*(1-f);s.obj.rotation.x=t*10
   if(idx%3===0){let mist=halo(0xf44485,.42);mist.position.copy(s.obj.position);addEffect(mist,.35,(u,d)=>{mist.material.opacity=1-u;mist.position.y-=d*4*u})}
   if(f>=1){pulse(s.end,0xfa486e,1.3,.44,24);if(mini?.hp>0&&mini.p.distanceTo(s.end)<1.34)miniHit(2*(8+pressure()));if(hero.p.distanceTo(s.end)<1.34)damage(2*(8+pressure()));s.obj.removeFromParent();s.obj.material.dispose();shots.splice(i,1)}
 }
 if(!over){
  progressLevels()
  if(!walking&&!warp&&!actors.length&&!remaining&&!ult){warp=1.15;grace=2;fxBus.play('wave')}
  if(queued&&!walking&&!warp&&!bind&&!stun&&!qa&&!preview&&!ult&&shake<.25){queued--;boon()}
 }
 for(let i=effects.length-1;i>=0;i--){
  const e=effects[i];e.age+=dt
  if(e.age>=e.life){destroyEffect(e);effects.splice(i,1)}
  else e.tick(e.age/e.life,dt)
 }
 for(const l of [sun,sun.target,key,key.target])l.position.copy(hero.p)
 key.position.add(V(4,4,5))
 sun.position.add(V(-8,16,-12))

 fxBus.update(dt,clamp(actors.length*.1,0,1))
}
// The player keeps the exact battle state while the night drive is open.
const circuit=new T.CatmullRomCurve3([
 [2.7,47],[2.7,33],[2.7,17],[2.7,10],[3.4,6.7],[6.7,3.4],[10,2.7],[18,2.7],[32,2.7],[43,2.7],[49,2.7],
 [51,2.1],[52.4,0],[51,-2.1],[49,-2.7],[43,-2.7],[29,-2.7],[13,-2.7],[8,-2.7],[3.9,-2.1],
 [.2,.2],[-2.1,3.9],[-2.7,8],[-2.7,16],[-2.7,32],[-2.7,47],[-2.7,54],[-2.1,56],[0,57.4],[2.1,56],[2.7,54]
].map(([x,z])=>V(x,0,z)),true,'centripetal')
circuit.arcLengthDivisions=1600
const circumference=circuit.getLength(),lane=V(),nose=V(),startCam=V(),dolly=V(),ahead=V()
const distanceOnTrack=m=>((m%circumference)+circumference)%circumference/circumference
function toggleRide(){
 if(zone||realm(zone))return
 cruise=!cruise;if(cruise)releaseMouse();else captureMouse();gate.visible=!cruise&&!walking;gear.hidden=cruise;for(const h of handheld)h.visible=false
 if(cruise){mileage=0;steer=0;pace=9.6}
 keys={};joy.x=joy.y=0;stick=look=null;ui.clear()
 ui.root.classList.toggle('vh-ride-mode',cruise)
 ui.buttons.ride.setAttribute('aria-pressed',String(cruise))
 ui.buttons.ride.title=cruise?say('Exit ride','Salir del paseo'):say('City ride','Paseo')
 ui.buttons.ride.setAttribute('aria-label',ui.buttons.ride.title)
 ui.root.querySelector('.vh-drive-info').textContent=touch?say('Left pad to steer   ·   Tap car to exit','Control izquierdo   ·   Toca el coche para salir'):say('A D   Steer      W S   Speed      V   Return','A D   Dirección      W S   Velocidad      V   Volver')
 cast.visible=stuff.visible=!cruise
 $('#enemy').hidden=cruise
 if(!cruise){
  fxBus.drive(false,0)
  courier.rotation.y=0
  rig.update(0,hero.p,hero.v,{aspect:innerWidth/innerHeight,sprint,dash:dash>0,ult,shake:shaking&&!paused?shake:0,fallen:over?1:0})
  animateDistrict(0)
 }
}
function tour(dt){
 const mx=+!!(keys.KeyD||keys.ArrowRight)-!!(keys.KeyA||keys.ArrowLeft)+joy.x
 const mz=+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown)+joy.y
 const turn=circuit.getTangentAt(distanceOnTrack(mileage-2),startCam).dot(circuit.getTangentAt(distanceOnTrack(mileage+4),ahead))
 const rate=clamp(9.6+5.5*mz,4.1,15.1)*(.38+.62*T.MathUtils.smoothstep(turn,-.25,.94))
 pace+=(rate-pace)*(1-Math.exp(-6*dt))
 steer+=(clamp(mx,-1,1)*1.25-steer)*(1-Math.exp(-4.8*dt))
 mileage+=pace*dt
 const u=distanceOnTrack(mileage)
 circuit.getPointAt(u,courier.position)
 circuit.getTangentAt(u,nose)
 lane.set(-nose.z,0,nose.x)
 courier.position.addScaledVector(lane,steer)
 courier.rotation.y=-Math.atan2(nose.x,-nose.z)
 const aspect=innerWidth/innerHeight,portrait=aspect<1
 cam.aspect=aspect;cam.fov=(portrait?66:55)+.51*(pace-9.6);cam.updateProjectionMatrix()
 const setback=portrait?8.9:7.3
 dolly.copy(courier.position).addScaledVector(nose,-setback)
 dolly.y=2.05+clamp(1-turn,0,1)*1.25
 // Follow the car's heading through the two tight turns. Limit lateral camera travel before the parked lane.
 const margin=5.35+2.95*T.MathUtils.smoothstep(Math.max(courier.position.x,courier.position.z),44,49.5)
 if(Math.abs(courier.position.x)>14)dolly.z=clamp(dolly.z,-margin,margin)
 if(Math.abs(courier.position.z)>14)dolly.x=clamp(dolly.x,-margin,margin)
 if(mileage<.35||!dt||idx<=1)cam.position.copy(dolly)
 else cam.position.lerp(dolly,1-Math.exp(-11.2*dt))
 if(cam.position.distanceToSquared(courier.position)<14)cam.position.y=Math.max(cam.position.y,3.8)
 const nearTurn=1-T.MathUtils.smoothstep(Math.hypot(cam.position.x-courier.position.x,cam.position.z-courier.position.z),5.7,7.4)
 ahead.copy(courier.position).addScaledVector(nose,3.7-3.9*nearTurn);ahead.y=1.67-1.2*nearTurn
 cam.lookAt(ahead);cam.updateMatrixWorld()
 for(const l of [sun,sun.target])l.position.copy(courier.position)
 sun.position.add(V(-8,16,-12))
 fxBus.drive(true,(pace-4.1)/11);fxBus.update(dt,0)
}

function animateDistrict(dt,origin=hero.p){
 nightClock+=dt;rainTime.value=nightClock
 const ph=nightClock*1.32
 omen.position.y=10.35+.27*Math.sin(ph)
 omen.rotation.y=.29*Math.sin(ph*.54)
 omen.scale.set(.88+.026*Math.sin(ph),.88-.036*Math.sin(ph),.88+.026*Math.sin(ph))
 aura.material.opacity=.37+.05*Math.cos(ph*1.4)
 ferris.rotateZ(dt*.053)
 if(!cruise){
  ambientCar+=dt
  courier.position.set(2.7,0,-24-67*(1-Math.exp(-ambientCar*.098)))
  courier.scale.setScalar(1)
 }else courier.scale.setScalar(1)
}
let samples=[],stats=[],last=0
const locator=document.createElement('div')
locator.style.cssText='position:absolute;width:26px;height:26px;border:2px solid #76ffff;border-radius:50%;box-shadow:0 0 0 2px #06131f,0 0 12px #00ecff;transform:translate(-50%,-50%);pointer-events:none'
locator.innerHTML='<svg viewBox="0 0 24 14" width="22" style="position:absolute;left:2px;top:-17px;filter:drop-shadow(0 2px 2px black)"><path fill="#ffe28e" stroke="#422715" d="M0 0L12 5 24 0 12 14Z"/></svg>'
$('#enemy').append(locator)
const screenHero=V(),screenMini=V()
function frame(dt,sim=true){
 countFrame();idx++
 gear.hidden=paused||over||cruise
 if(sim&&!paused&&!cruise)simulate(dt)
 if(!paused)animateDistrict(dt)
 party(nightClock,zone,centre(zone),realm(zone))
 if(cruise){
  reticle.hidden=true
  flash.style.opacity=0
  tour(dt)
  frontiers.tour(paused?0:dt,courier.position)
  gfx.render(world,cam)
  return
 }
 flash.style.opacity=Math.max(0,shock-.31)*(shaking?1.35:.21)
 rig.update(paused?0:dt,hero.p,hero.v,{clearance,aspect:innerWidth/innerHeight,sprint,dash:dash>0,ult,shake:shaking&&!paused?shake:0,fallen:over?1:0,focus:follow&&wind&&follow.hp>0?follow.p:null})
 paintAim()
 screenHero.copy(hero.p).add(V(0,.73,0)).project(cam)
 if(mini?.hp>0)screenMini.copy(mini.p).add(V(0,.55,0)).project(cam)
 locator.hidden=over||rig.far<.46&&!(ult>0&&casting===3)
 if(!locator.hidden){locator.style.top=50-50*screenHero.y+'%';locator.style.left=50+50*screenHero.x+'%'}
 for(const a of actors){
  const v=bone.copy(a.p);v.y+=a.height*(a.kind===1?1.31:a.kind===4?.73:a.kind===7?1.22:a.kind===0?1.13:1)+.17;v.project(cam)
  const closeTo=p=>Math.abs(p.x-v.x)*innerWidth<104&&Math.abs(p.y-v.y)*innerHeight<132
  const hudZone=(v.y>.44&&(v.x<-.47||v.x>.53||boss?.hp>0))||(v.x>.42&&v.y<-.29)||(v.y<-.74)
  const visible=!hudZone&&(actors.length<15||a.hp<a.max||a.p.distanceToSquared(hero.p)<22)&&!a.boss&&rig.far<.46&&!closeTo(screenHero)&&!(mini?.hp>0&&closeTo(screenMini))&&(!ult||ult<.25)&&v.z<1&&v.z>0&&Math.abs(v.x)<1&&Math.abs(v.y)<.89&&a.hp>0&&a.age>.5
  a.el.style.display=visible?'block':'none'
  if(visible){a.el.style.left=(50+50*v.x)+'%';a.el.style.top=(50-50*v.y)+'%';a.el.lastChild.firstChild.style.width=(100*a.hp/a.max)+'%'}
 }
 frontiers.tick(paused?0:dt,t,hero.p,rig.viewYaw,lang,paused)
 shadowCoven.paint(actors,t)
 ui.update({secondId,charge2,ultLevel:powerLevels[ultimateId],ultLevel2:powerLevels[secondId]||1,zone:walking?zone+1:zone||realm(zone),zoneName:frontiers.name(walking?zone+1:zone,lang)+' '+(zone>5?'∞ '+(zone+1):(zone+1)+'/6'),
 bossName:boss?.title?.[lang==='es'?1:0]||'',bossSkills:boss?.skills.map(skillName).join(' · ')||'',
 miniHP:mini?.hp||0,miniMax:mini?.max||0,miniRespawn:mini?.revive||0,bind,bindMax,stun,slow,silence,
 bossHP:boss?Math.max(0,boss.hp):0,bossMax:boss?.max||0,miniRank:ranks[6],forgeRank:ranks[7],forgeTime,ultimateId,zoom:rig.zoom,shaking,hp,maxHp,stamina,charge,wave,kills,score,level,hero:hero.p,yaw:rig.viewYaw,foes:actors.filter(a=>a.hp>0).map(a=>({x:a.p.x,z:a.p.z,color:curses[a.kind]?.[0],boss:a.boss})),dashCD:cd,muted,paused,combo,chain,touch,lang})
 if(preview==='market'){
  const side=Number(opts.get('side'))||1,x=Number(opts.get('x'))||18,z=Number(opts.get('stop'))||123
  cam.position.set((x-6.6)*side,2.06,-z+1.2)
  cam.lookAt(x*side,1.75,-z)
 }
 gfx.render(world,cam)
 if(qa){let y=hero.p.y,p=cam.position;stats.push([t,hero.p.x,y,hero.p.z,Math.hypot(p.x,p.z),p.y,actors.length,ult]);}
}
function tick(now){
 if(graphicsLost||document.hidden){last=now;requestAnimationFrame(tick);return}
 let d=last?now-last:16.67;last=now
 if(!paused&&idx>5){samples.push(d);if(samples.length>600)samples.shift()}
 if(idx%15===0||idx===1){
  meter.style.display=perf?'block':'none'
  const sorted=[...samples].sort((a,b)=>a-b),avg=samples.reduce((a,b)=>a+b,0)/samples.length
  meter.textContent=(1000/avg||0).toFixed(1)+' fps   '+(avg||0).toFixed(2)+' ms    p95 '+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(1)+' ms  /  '+gfx.info.render.triangles+' tris'
 }
 if(paused&&choice&&!needsRefresh)return void requestAnimationFrame(tick)
 needsRefresh=false
 frame(Math.min(.042,d*.001));requestAnimationFrame(tick)
}
if(preview||qa){
 wave=clamp(Number(opts.get('wave'))||(['boss','gore','overview'].includes(preview)?5:1),1,999)
 rig.zoom=clamp(Number(opts.get('zoom'))||(preview==='overview'?1:0),0,1)
}
if((preview||qa)&&opts.has('zone')){
 arrive(clamp(Number(opts.get('zone'))|0,1,99))
 hero.p.set(0,0,-centre(zone)+Number(opts.get('offset')||0))
 rig.yaw=Number(opts.get('yaw')||0)
 if(opts.has('pitch'))rig.pitch=Number(opts.get('pitch'))
 startWave()
 secondId=(ultimateId+3)%10;charge2=100
 if(opts.has('wave')){wave=Number(opts.get('wave'))||wave;startWave()}
}else startWave()
if(preview||qa){
 powerLevels[ultimateId]=clamp(Number(opts.get('rank'))|0,1,10);enchant(false)
 if(opts.has('street'))hero.p.set(0,0,-42)
 if(preview==='coven'){
  for(const a of actors)free(a);actors.length=0;remaining=100;gap=20
  for(let j=0;j<8;j++)spawn(['Po','Dipsy','LaaLaa','Tinky'][j%4],(j-3.5)*1.98,-2.7+Math.abs(j-3.5)*.46,false,true,false,j)
 }
 if(preview==='binder'){apply({id:6,tier:1});captor=spawn('Po',.3,6,false,true,false,4);bind=bindMax=10;gripTime=1.2}

 if(preview==='ride'){toggleRide();mileage=Number(opts.get('distance')||0)}
 if(preview==='rideexit'){
  toggleRide();for(let i=0;i<720;i++)tour(1/60);toggleRide()
 }
 if(preview==='swarm'||preview==='forge'||preview==='gore'||preview==='overview'||preview==='boss'||preview==='ult'){
  if(wave>1){
   const count=Math.min(remaining,preview==='swarm'?(touch?36:56):12)
   for(let i=0;i<count;i++){let a=2.4*i,r=5+11*(i/count);spawn(['Po','Dipsy','LaaLaa'][i%3],Math.sin(a)*r,hero.p.z+Math.cos(a)*r,false,true)}
   remaining-=count
  }
  if(boss)boss.age=1.5
  apply({id:6,tier:2});if(preview!=='ult')apply({id:7,tier:3})
 }
 const seconds=opts.has('at')?Number(opts.get('at')):preview==='boss'?1.55:preview==='gore'?.38:preview==='ride'?0:preview==='ult'?.73:preview==='run'?.33:preview==='edge'?0:qa?Number(qa)||6.4:.1
 if(preview==='ult'||preview==='impact'){charge=100;input('ult',true)}
 if(preview==='gore')for(const a of actors)if(!a.boss)enemyDamage(a,1e6)
 if(preview==='heat'){combo=20;chain=3}
  if(preview==='run')keys.KeyW=true
 if(preview==='ashes'){grace=0;damage(10000)}
 if(preview==='dive'){input('jump',true);for(let j=0;j<14;j++)simulate(1/60);input('attack',true)}
 if(preview==='walk'){beginWalk();keys.KeyW=true;keys.sprint=true}
 if(preview==='edge')hero.p.z=84.28
 if(preview==='cross'){hero.p.set(0,0,0);rig.yaw=rig.viewYaw=Math.PI/2}
 for(let i=0;i<Math.round(seconds*60);i++){simulate(1/60);rig.update(1/60,hero.p,hero.v,{aspect:innerWidth/innerHeight,sprint,dash:dash>0,ult,shake:shaking&&!paused?shake:0,fallen:over?1:0})}
 frame(1/60,false);document.title='Vesper '+[hero.p.x,hero.p.y,hero.p.z,cam.position.x,cam.position.y,cam.position.z,actors.length].map(n=>n.toFixed(3)).join(' ')
}else {frame(0,false);select();requestAnimationFrame(tick)}
if(preview==='select')select();if(preview==='tiers')boon();if(preview==='portal'){wave=10;beginWalk();frame(0,false)}
if(preview||qa){
 // A one-shot headless capture can run before Chromium composites the WebGL layer.
 // Copy this exact frame to a 2D canvas only for static QA. Normal play renders directly.
 const out=document.createElement('canvas')
 out.width=canvas.width;out.height=canvas.height
 out.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
 out.getContext('2d').drawImage(canvas,0,0);canvas.after(out)
 // A virtual device may change size once its address bar has collapsed.
 window.addEventListener('resize',()=>{
  size();frame(0,false);out.width=canvas.width;out.height=canvas.height
  out.getContext('2d').drawImage(canvas,0,0)
 })
 if(opts.has('debug')){
  const gl=gfx.getContext(),px=new Uint8Array(4)
  gl.readPixels(canvas.width>>1,canvas.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
  meter.style.display='block';meter.style.bottom='20%';meter.style.whiteSpace='pre-wrap';meter.style.maxWidth='90vw';meter.style.background='#04091abb'
  meter.textContent=JSON.stringify([canvas.width,canvas.height,gfx.info.render,gl.getError(),gl.isContextLost(),[...px]])+'\n'+errors.join('\n')
 }
}
if(!graphicsLost&&!errors.length)cover.hidden=true;else if(errors.length)fail(errors.join('\n'))

