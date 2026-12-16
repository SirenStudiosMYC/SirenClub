import * as T from './three.js'

// The positive direction of the avenue is -Z. Distances are in metres.
export const centre=i=>i>0?102+84*(i-1):0
import {profile,realm,cities} from './arc.js'
import {panorama} from './nova.js'
const style=realm
const order=[[0,3,2,4,5,6,7,1],[1,4,3,2,6,0,7,5],[5,2,1,4,0,3,7,6],[7,0,2,5,3,4,1,6],[4,3,6,1,2,0,5,7],[6,7,3,0,2,4,5,1]]
export const arts=i=>order[style(i)].slice(0,Math.min(8,3+2*i))
export const signature=i=>order[style(i)][0]
const name=i=>cities[style(i)]
const v=(...a)=>new T.Vector3(...a),tau=Math.PI*2
const C=hex=>new T.Color(hex)
const glow=(color,n=2)=>new T.MeshBasicMaterial({color:C(color).multiplyScalar(n)})
function mesh(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
}
function dispose(group){
 group.removeFromParent()
 const materials=new Set(),shapes=new Set()
 group.traverse(o=>{
  if(o.isInstancedMesh)o.dispose()
  if(o.geometry)shapes.add(o.geometry)
  if(o.material&&!o.userData.shared)materials.add(o.material)
 })
 for(const g of shapes)g.dispose()
 for(const m of materials){if(m.userData.owned)m.map.dispose();m.dispose()}
}
// Surfaces shared within each block. No mesh allocation during a normal game tick.
function batch(parent){
 const store=new Map(),temp=new T.Object3D(),axis=v(0,1,0)
 function add(g,m,pos,size,rotation=null,tint=null){
  const key=g.uuid+m.uuid
  if(!store.has(key))store.set(key,{g,m,items:[]})
  temp.position.copy(pos);temp.scale.copy(size)
  if(rotation?.isQuaternion)temp.quaternion.copy(rotation)
  else temp.rotation.set(...(rotation||[0,0,0]))
  temp.updateMatrix();store.get(key).items.push([temp.matrix.clone(),tint])
 }
 const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,24),ball=new T.IcosahedronGeometry(.5,1)
 const box=(m,x,y,z,w,h,d,rot,tint)=>add(cube,m,v(x,y,z),v(w,h,d),rot,tint)
 const round=(m,x,y,z,w,h,d,rot,tint)=>add(tube,m,v(x,y,z),v(w,h,d),rot,tint)
 const orb=(m,x,y,z,w,h,d,rot,tint)=>add(ball,m,v(x,y,z),v(w,h,d),rot,tint)
 const beam=(m,a,b,r,tint)=>{
  const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5)
  add(cube,m,mid,v(r,delta.length()+r*.09,r),new T.Quaternion().setFromUnitVectors(axis,delta.normalize()),tint)
 }
 function finish(){
  for(const {g,m,items} of store.values()){
   const o=new T.InstancedMesh(g,m,items.length)
   items.forEach(([mat,color],i)=>{o.setMatrixAt(i,mat);if(color)o.setColorAt(i,color)})
   parent.add(o)
  }
  store.clear()
 }
 return {box,round,orb,beam,finish}
}
export function createFrontiers({world,touch,bank,clone,hemi,sun,groundMat,maps,old}){
 const streetLife={tick(){},reflecting(){}}
 const blocks=new Map()
 let path=null,destination=0
 const signs=document.createElement('div')
 signs.id='line-guide';signs.hidden=true
 signs.innerHTML='<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" stroke="#73ffff" fill="none"/><path d="M18 5L28 27 18 22 8 27Z" fill="#78fff3"/></svg><div><small></small><strong></strong></div><b></b>'
 document.body.append(signs)
 const arrow=signs.querySelector('svg'),action=signs.querySelector('small'),place=signs.querySelector('strong'),meters=signs.querySelector('b')
 let current=-1,district=-1,area=null
 const mist=[0x2a4977,0xc7e3d5,0x93e1ed,0x381459,0x162043,0x722125]
 function rebuild(){enter(0)}
 function enter(index){
  current=index
  const j=style(index),day=j===1||j===2
  if(j!==district){
   if(area)dispose(area)
   area=panorama(bank['World'+j],maps);world.add(area)
   district=j
  }
  area.position.z=-centre(index)
  for(const o of old){
   o.visible=!j
   if(!j){o.userData.novaOrigin??=o.position.z;o.position.z=o.userData.novaOrigin-centre(index)}
  }
  world.fog.color.setHex(mist[j]);world.fog.density=day?.012:j===5?.013:j===0?.012:.009
  world.background=j?world.fog.color:maps.sky
  hemi.color.setHex(day?0xe7ffff:j===5?0xffb389:0xbcd1ff);hemi.intensity=day?1.84:.96
  sun.color.setHex(day?0xffefd6:j===5?0xff9a58:0xbbe6ff);sun.intensity=day?2.7:1.39
 }
 function guide(index,show){
  if(path){dispose(path);path=null}
  signs.hidden=!show
  if(!show)return
  destination=index+1
  const z=-centre(index)-(index?18.5:10.8)
  path=new T.Group();world.add(path)
  const light=glow(0x45fff5,3),violet=glow(0xaf24ff,3.4)
  const {beam,finish}=batch(path)
  for(let at=-centre(index);at>z+2;at-=2)
   for(const side of [-1,1])beam(light,v(.54*side,.064,at),v(0,.064,at-.55),.045)
  for(let n=0;n<32;n++){
   const a=tau*n/32,x=Math.cos(a),y=Math.sin(a),r=n%4?2.58:2.83
   beam(n%4?light:violet,v(x*2.47,2.15+y*2.47,z),v(x*r,2.15+y*r,z),.051)
  }
  finish()
  mesh(path,new T.TorusGeometry(2.4,.035,6,72),light,0,.07,z).rotation.x=Math.PI*.5
  for(const r of [2.12,2.36])mesh(path,new T.TorusGeometry(r,.055,6,72),r<2.2?light:violet,0,2.15,z)
  const field=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},
   vertexShader:'varying vec2 xy;void main(){xy=position.xy/2.12;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 xy;uniform float time;void main(){float r=length(xy);float a=atan(xy.y,xy.x);float w=sin(4.*a+r*15.-time*2.+sin(6.*a+time));float d=.12+.43*pow(r,4.)+.17*pow(.5+.5*w,4.);gl_FragColor=vec4(mix(vec3(.14,.74,1.),vec3(.62,.08,1.),.5+.5*w),d);}'})
  mesh(path,new T.CircleGeometry(2.12,72),field,0,2.15,z);path.userData={field,z}
 }
 const fogColor=C(0),base=C(0xbcd1ff),extra=C(0xffffff)
 function tick(dt,t,p,yaw,lang,paused){
  if(district===5)area.material.emissiveIntensity=2.65+.37*Math.sin(t*4)+.13*Math.sin(t*8)
  if(!path)return
  signs.hidden=paused
  const detour=destination===1&&Math.abs(p.x)>10&&p.z>-12
  path.userData.field.uniforms.time.value=t
  const range=p.z-path.userData.z
  const angle=Math.atan2(-p.x,detour?p.z:range)-yaw
  arrow.style.transform='rotate('+angle+'rad)'
  const es=lang==='es'
  action.textContent=es?'ENTRA AL PORTAL':'ENTER THE PORTAL'
  place.textContent=name(destination,lang)
  meters.textContent=Math.ceil(Math.hypot(p.x,range))+' m'
 }
 function reflecting(on){streetLife.reflecting(on);for(const b of blocks.values())b.asphalt.visible=!on}
 enter(0)
 return {guide,enter,rebuild,tick,name,reflecting,blocks,tour:streetLife.tick}
}
