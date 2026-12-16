import * as T from './three.js'

// Position-based ragdoll in world metres. Sample the outgoing take before
// integrating. Bone lengths and shoulder/pelvis widths come from this avatar.
export function fallingBody(hero,ground,velocity,forward){
 const gold=hero.id==='Aureo', vec=()=>new T.Vector3()
 const particles=[],links=[],bones=[],root=hero.model
 const impulse=velocity.clone().clampLength(0,2.45).addScaledVector(forward,-1.18)
 root.updateWorldMatrix(true,true)
 function particle(name,radius){
   const node=root.getObjectByName(name)
   const p=node.getWorldPosition(vec()),prev=p.clone().addScaledVector(impulse,-1/120)
   const point={node,p,prev,radius}
   particles.push(point)
   return point
 }
 function brace(a,b){
   links.push([a,b,a.p.distanceTo(b.p)])
 }
 function chain(names,radii){
   const nodes=names.map((name,i)=>particle(name,radii[i]))
   for(let i=1;i<nodes.length;i++){
     const a=nodes[i-1],b=nodes[i]
     brace(a,b)
     bones.push([a,b])
   }
   return nodes
 }
 const spine=chain(['pelvis','Spine','Spine1','Spine2','Neck','Head'],[.145,.13,.14,.15,.092,.145])
 const pelvis=spine[0],chest=spine.at(-3),neck=spine.at(-2),head=spine.at(-1)
 brace(pelvis,chest);brace(chest,head);brace(spine[1],neck)
 const shoulders=[],hips=[]
 for(const s of ['l','r']){
   const prefix=s==='l'?'Left':'Right'
   const arm=chain(['Arm','ForeArm','Hand'].map(n=>prefix+n),[.075,.065,.065])
   const leg=chain(['thigh_'+s,'calf_'+s,'foot_'+s,'ball_'+s],[.105,.084,.094,.055])
   for(const a of [neck,chest,pelvis])brace(arm[0],a)
   brace(leg[0],pelvis);brace(leg[0],chest);brace(leg[0],arm[0])
   brace(leg[1],leg[3])
   shoulders.push(arm[0]);hips.push(leg[0])
 }
 brace(...shoulders);brace(...hips)
 brace(hips[0],shoulders[1]);brace(hips[1],shoulders[0])
 const tmp=vec(),delta=vec(),goal=vec(),q=new T.Quaternion(),inv=new T.Quaternion()
 const rest=particles.map(({node})=>node.quaternion.clone())
 const pos=pelvis.node.position.clone()
 let debt=0
 function integrate(){
   for(const k of particles){
     tmp.subVectors(k.p,k.prev).multiplyScalar(.993)
     k.prev.copy(k.p);k.p.add(tmp);k.p.y-=9.81/(120*120)
   }
   for(let j=0;j<7;j++){
     for(const [a,b,d] of links){
       delta.subVectors(b.p,a.p)
       delta.multiplyScalar(.5*(1-d/Math.max(delta.length(),1e-6)))
       a.p.add(delta);b.p.sub(delta)
     }
     for(const k of particles){
       const floor=ground(k.p)+k.radius
       if(k.p.y<floor){
         k.p.y=floor
         k.prev.y=floor
         k.prev.x+=.31*(k.p.x-k.prev.x)
         k.prev.z+=.31*(k.p.z-k.prev.z)
       }
     }
   }
 }
 return {
   // Reset only the channels modified by the last solve, before the mixer.
   reset(){particles.forEach(({node},i)=>node.quaternion.copy(rest[i]));pelvis.node.position.copy(pos)},
   step(dt,weight){
     particles.forEach(({node},i)=>rest[i].copy(node.quaternion));pos.copy(pelvis.node.position)
     debt+=Math.min(.1,dt)
     while(debt>=1/120){integrate();debt-=1/120}
     pelvis.node.position.lerp(pelvis.node.parent.worldToLocal(tmp.copy(pelvis.p)),weight)
     for(const [a,b] of bones){
       a.node.parent.getWorldQuaternion(inv).invert()
       b.node.getWorldPosition(tmp)
       tmp.sub(a.node.getWorldPosition(delta)).normalize().applyQuaternion(inv)
       goal.subVectors(b.p,a.p).normalize().applyQuaternion(inv)
       q.setFromUnitVectors(tmp,goal).multiply(a.node.quaternion)
       a.node.quaternion.slerp(q,weight)
     }
     root.updateWorldMatrix(true,true)
   }
 }
}

