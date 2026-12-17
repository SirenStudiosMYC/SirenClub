import * as T from './three.js'

// Secondary motion is applied after the mixer. Each anchor and lever arm
// comes from the supplied skin. Never feed a simulated pose back as rest.
export function secondaryMotion(model){
 const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion()
 const delta=vec(),base=vec(),tip=vec(),previous=vec(),goal=vec(),velocity=vec()
 const inv=quat(),rotation=quat(),scale=vec(),parentPos=vec()
 const links=[]
 for(const side of ['l','r'])for(const part of ['Breast','Glute']){
  const node=model.getObjectByName(part+'_'+side)
  const end=model.getObjectByName(part+'Tip_'+side)
  if(!node||!end)continue
  const chest=part==='Breast'
  links.push({node,q:node.quaternion.clone(),p:node.position.clone(),arm:end.position.clone().applyQuaternion(node.quaternion),
   last:vec(),speed:vec(),offset:vec(),rate:vec(),chest,omega:chest?18.5:21.5,damping:chest?.355:.39,
   response:chest?.74:.69,limit:Math.min(chest?.078:.062,end.position.length()*.64)})
 }
 // Ear tips flex more slowly than the smaller tail.
 for(const [name,endName,isEar] of [['Ear_l','EarEnd_l',true],['Ear_r','EarEnd_r',true],['Tail','TailEnd',false]]){
  const node=model.getObjectByName(name),end=model.getObjectByName(endName)
  if(!node||!end)continue
  links.push({node,q:node.quaternion.clone(),p:node.position.clone(),arm:end.position.clone().applyQuaternion(node.quaternion),
   last:vec(),speed:vec(),offset:vec(),rate:vec(),omega:isEar?18:26,damping:.56,response:isEar?.44:.31,limit:isEar?.055:.032,hinge:true})
 }
 let ready=false,lastYaw=0
 function step(dt,reset=false,seated=false){
  if(dt<=0&&ready&&!reset)return
  reset=reset||!ready||dt<=0||dt>.1
  // Explicit chair rotation comes from the smoothed drag, not the idle pose.
  const yaw=model.rotation.y
  const turn=seated&&!reset?T.MathUtils.clamp(Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw))/dt,-12,12):0
  lastYaw=yaw
  ready=true
  const steps=Math.max(1,Math.ceil(120*dt)),h=dt/steps
  model.updateWorldMatrix(true,true)
  for(const link of links){
   const {node,q,p,arm,last,speed,offset,rate,omega,damping,response,limit}=link
   const mat=node.parent.matrixWorld
   mat.decompose(parentPos,inv,scale)
   const size=Math.max(.001,scale.y)
   base.copy(p).add(arm).applyMatrix4(mat)
   previous.subVectors(base,last)
   last.copy(base)
   // Ignore respawns, portal jumps and changes between character previews.
   if(reset||previous.lengthSq()>1.44){
    offset.setScalar(0);rate.setScalar(0);speed.setScalar(0)
    node.position.copy(p);node.quaternion.copy(q)
    continue
   }
   velocity.copy(previous).divideScalar(dt).clampLength(0,16)
   if(seated&&!link.hinge){
    // Tangential velocity at the end of the lever, relative to the Y axis
    // of the seat. Stopping and reversing the chair produce opposite impulses.
    tip.copy(arm).applyQuaternion(inv).multiplyScalar(size*turn*(link.chest?.82:1.32))
    velocity.x+=tip.z;velocity.z-=tip.x
   }
   delta.subVectors(velocity,speed).clampLength(0,6*size)
   speed.copy(velocity)
   const amount=!seated?1:link.hinge?.32:link.chest?1:.88
   rate.addScaledVector(delta,-response*amount)
   for(let n=0;n<steps;n++){
    rate.addScaledVector(offset,-omega*omega*h).multiplyScalar(Math.exp(-2*damping*omega*h))
    offset.addScaledVector(rate,h)
    // The cushion supports the pelvis without removing lateral motion.
    if(seated&&!link.hinge&&!link.chest&&offset.y<-.012*size){
     offset.y=-.012*size;rate.y=Math.max(0,rate.y)
    }
    if(offset.lengthSq()>(limit*size*amount)**2){
     offset.setLength(limit*size*amount)
     goal.copy(offset).normalize()
     rate.addScaledVector(goal,-Math.max(0,rate.dot(goal)))
    }
   }
   // Convert world inertia to the animated parent frame, including miniatures.
   delta.copy(offset).applyQuaternion(inv.invert()).divideScalar(size)
   node.position.copy(p).addScaledVector(delta,link.hinge?0:.5)
   goal.copy(arm).addScaledVector(delta,link.hinge?1:.5).normalize()
   rotation.setFromUnitVectors(tip.copy(arm).normalize(),goal)
   node.quaternion.copy(rotation).multiply(q)
  }
 }
 return {step}
}
