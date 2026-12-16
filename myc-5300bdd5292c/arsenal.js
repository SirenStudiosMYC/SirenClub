import * as T from './three.js'
import {mergeGeometries} from './buf.js'
const V=(...v)=>new T.Vector3(...v),Y=V(0,1,0),Z=V(0,0,-1),templates=new Map()
export const ranged={
 Vesper:{color:0xffc778,delay:.32,range:25,hit:1.33,tip:.29},
 Lobo:{color:0xff674a,delay:.81,range:12,hit:2.06,tip:.62},
 Helix:{color:0x45ecff,delay:.128,range:27,hit:.56,tip:.64},
 Pulsar:{color:0xd788ff,delay:.73,range:22,hit:1.72,tip:.56}
}
// A single shared surface and a luminous inlay for each arcade prop.
export function prop(key){
 if(templates.has(key))return templates.get(key).clone()
 const {color,tip}=ranged[key],root=new T.Group(),body=[],light=[]
 const steel=0x4d5669,carbon=0x1d2334,black=0x101528,trim=0xe9d1a0
 function add(geo,x,y,z,tint,rx=0,rz=0){
  if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
  geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z)
  const rgb=new T.Color(tint),count=geo.attributes.position.count,arr=new Float32Array(count*3)
  for(let i=0;i<count;i++)rgb.toArray(arr,i*3)
  geo.setAttribute('color',new T.BufferAttribute(arr,3))
  ;(tint===color?light:body).push(geo)
 }
 const block=(x,y,z,w,h,d,c,r=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,r)
 const disc=(x,y,z,r,h,c)=>add(new T.CylinderGeometry(r,r,h,12),x,y,z,c,Math.PI/2)
 const loop=(z,r,s,c)=>add(new T.TorusGeometry(r,s,6,24),0,.092,z,c)
 block(0,.004,.008,.055,.18,.071,carbon,-.26)
 for(let i=0;i<6;i++)block(0,-.065+i*.019,.027-i*.005,.058,.007,.073,steel,-.26)
 block(0,-.085,.032,.064,.019,.082,black,-.26)
 block(0,.066,-.066,.076,.063,.245,black)
 if(key==='Vesper'){
  block(0,.119,-.102,.08,.08,.322,trim)
  block(0,.165,-.084,.053,.017,.284,steel)
  disc(0,.112,-.26,.043,.06,carbon)
  loop(-tip,.026,.006,color)
  for(const s of [-1,1]){
   block(.042*s,.111,-.128,.004,.012,.18,color)
   for(let j=0;j<4;j++)block(.042*s,.125,.032-.014*j,.008,.048,.006,carbon,.19)
  }
 }else if(key==='Lobo'){
  block(0,.101,-.025,.119,.116,.315,0x9c261c)
  for(const s of [-1,1]){
   disc(.045*s,.091,-.383,.045,.474,steel)
   disc(.045*s,.091,-.594,.054,.056,black)
   disc(.045*s,.091,-.625,.029,.009,color)
  }
  block(0,.15,-.273,.073,.023,.57,carbon)
  block(0,.04,-.304,.16,.065,.217,0x98341e)
  for(let j=0;j<5;j++)block(0,.045,-.22-j*.04,.169,.071,.015,black)
  for(let j=0;j<3;j++)block(0,.093,.002-j*.04,.123,.048,.019,color,.25)
  block(0,.069,.128,.087,.089,.14,carbon,.16)
 }else if(key==='Helix'){
  block(0,.092,-.112,.106,.103,.423,0x304ca7)
  disc(0,.092,-.448,.037,.385,color)
  for(const side of [-1,1]){
   block(.056*side,.093,-.383,.026,.043,.436,0xe4eff6)
   block(.055*side,.136,-.124,.026,.027,.39,steel)
   block(.056*side,.096,-.061,.01,.022,.17,color)
   for(let i=0;i<7;i++)block(.073*side,.094,-.195-.027*i,.009,.029,.011,carbon,-.34)
  }
  for(let j=0;j<4;j++)loop(-.41-j*.068,.067,.011,j===1?color:carbon)
  block(0,.17,-.04,.047,.037,.124,black)
  disc(0,.204,-.057,.032,.157,steel)
  disc(0,.204,.024,.026,.008,color)
  block(0,.001,-.146,.078,.125,.074,steel,.25)
 }else{
  disc(0,.092,-.031,.101,.242,carbon)
  disc(0,.092,-.34,.057,.4,color)
  for(let j=0;j<4;j++)loop(-.105-.11*j,.118-j*.008,.012,j===1?color:trim)
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3,x=Math.cos(a)*.102,y=.092+Math.sin(a)*.102
   add(new T.OctahedronGeometry(1).scale(.052,.047,.228),x,y,-.318,0x6d50a7,0,a)
   disc(x,y,-.31,.014,.37,color)
  }
  loop(-tip,.068,.013,0xe1d4ff)
 }
 for(const [list,m] of [[body,new T.MeshStandardMaterial({vertexColors:true,metalness:.64,roughness:.32})],[light,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})]]){
  const merged=mergeGeometries(list,false)
  root.add(new T.Mesh(merged,m));list.forEach(g=>g.dispose())
 }
 templates.set(key,root)
 return root.clone()
}

// Solve the two arm segments from the animated shoulders, after locomotion.
// Restore before the next mixer tick, including clips with sparse rotation keys.
export function carry(hero,object,key){
 const node=k=>hero.model.getObjectByName(k),origin=V(),end=V(),axis=V(),dir=V(),right=V()
 const turn=new T.Quaternion(),inv=new T.Quaternion(),world=new T.Quaternion()
 const sockets=['Right','Left'].map((side,i)=>[node(side+'Arm'),node(side+'ForeArm'),node(side+'Hand'),node(i?'grip_l':'grip_r')])
 const rest=sockets.flat().map(b=>[b,b.quaternion.clone()])
 const reset=()=>{for(const [b,q] of rest)b.quaternion.copy(q)}
 function point(b,child,target){
  b.getWorldPosition(origin);child.getWorldPosition(end)
  b.parent.getWorldQuaternion(inv).invert()
  axis.subVectors(end,origin).normalize().applyQuaternion(inv)
  dir.copy(target).normalize().applyQuaternion(inv)
  turn.setFromUnitVectors(axis,dir)
  b.quaternion.premultiply(turn)
 }
 const tip=V(),forward=V(),aim=V(),target=V(),tmp=V()
 function fit(yaw,spot,kick,relax){
  for(const [b,q] of rest)q.copy(b.quaternion)
  const [r,e,h,g]=sockets[0]
  hero.model.getWorldQuaternion(world)
  forward.copy(Z).applyQuaternion(world).normalize()
  right.crossVectors(forward,Y).normalize()
  if(!relax){
   point(r,e,tmp.copy(forward).multiplyScalar(.82).addScaledVector(right,.18).addScaledVector(Y,-.58))
   point(e,h,tmp.copy(forward).addScaledVector(Y,.48+kick*.21))
   point(h,g,tmp.copy(forward).addScaledVector(Y,.17))
  }
  g.getWorldPosition(object.position)
  if(relax)aim.copy(forward).addScaledVector(Y,-.82).normalize()
  else if(spot)aim.subVectors(spot,object.position).normalize()
  else aim.set(Math.sin(yaw),0,-Math.cos(yaw))
  aim.addScaledVector(Y,.16*kick).normalize()
  // Preserve the vertical axis on turns, including when the avatar faces +Z.
  object.rotation.set(Math.asin(aim.y),Math.atan2(-aim.x,-aim.z),0,'YXZ')
  if(!relax&&key!=='Vesper'){
   const [l,f,palm,grip]=sockets[1]
   target.set(0,.04,-.22).applyQuaternion(object.quaternion).add(object.position)
   for(let i=0;i<3;i++){
    for(const [joint,child] of [[f,grip],[l,grip]]){
     joint.getWorldPosition(tmp)
     point(joint,child,tmp.subVectors(target,tmp))
    }
   }
  }
  return tip.set(0,.094,-ranged[key].tip).applyQuaternion(object.quaternion).add(object.position)
 }
 return {reset,fit}
}
