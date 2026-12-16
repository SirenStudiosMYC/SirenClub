import * as T from './three.js'

const vec=()=>new T.Vector3(), quat=()=>new T.Quaternion()
const sides=['l','r']

// Each supplied character has its own grip and back joint.
export function dressGold(model,source,display) {
 display.name='DisplayProp';display.rotation.y=-Math.PI/2
 model.getObjectByName('grip_r').add(display)
 model.getObjectByName('Armature').rotation.y=Math.PI
 if(!model.getObjectByName('tail_01_01_l'))return null
 return cloth(model)
}

// Fourteen longitudinal seams in the authored coat. The roots follow the waist,
// the remaining points have inertia, gravity, edge constraints and leg contacts.
function cloth(model) {
 const joint=k=>model.getObjectByName(k),waist=joint('pelvis')
 const chains=[],capsules=[],edges=[],tmp=vec(),axis=vec(),rel=vec(),diff=vec(),pivot=vec(),prior=vec(),shift=vec()
 const inv=quat(),delta=quat(),wanted=quat(),basis=quat()
 model.updateWorldMatrix(true,true)
 function point(b){
   const p=vec().setFromMatrixPosition(b.matrixWorld)
   return {b,q:b.quaternion.clone(),p,old:p.clone(),rest:p.clone(),dir:vec(),length:0}
 }
 for(const side of sides){
   for(const [a,b,r] of [['thigh','calf',.111],['calf','foot',.089]]){
     capsules.push({a:joint(a+'_'+side),b:joint(b+'_'+side),r,start:vec(),line:vec(),len:0})
   }
   let previous=null
   for(let col=1;col<=7;col++){
     const chain=[]
     for(let row=1;row<=5;row++)chain.push(point(joint('tail_0'+col+'_0'+row+'_'+side)))
     const tip=point(chain[4].b)
     tip.b=null;tip.p.multiplyScalar(2).sub(chain[3].p);tip.rest.copy(tip.p)
     chain.push(tip)
     for(let i=1;i<6;i++){
       const a=chain[i-1],b=chain[i]
       a.length=a.p.distanceTo(b.p)
       a.dir.subVectors(b.p,a.p).normalize().applyQuaternion(inv.setFromRotationMatrix(a.b.matrixWorld).invert()).normalize()
       if(previous)edges.push([previous[i],b,b.p.distanceTo(previous[i].p)])
     }
     chains.push(chain);previous=chain
   }
 }
 // The back is stitched above the vent only.
 for(let i=1;i<=2;i++)edges.push([chains[6][i],chains[13][i],chains[6][i].p.distanceTo(chains[13][i].p)])
 let warm=false,prevH=1/90
 const step=(time,reset=false)=>{
   const dt=Math.min(1/20,Math.max(0,time))
   if(!dt&&warm&&!reset)return
   for(const chain of chains)for(const p of chain)if(p.b)p.b.quaternion.copy(p.q)
   model.updateWorldMatrix(true,true)
   pivot.setFromMatrixPosition(waist.matrixWorld)
   shift.subVectors(pivot,prior);prior.copy(pivot)
   if(shift.lengthSq()>1.5||!warm||reset){warm=true;reset=true;shift.set(0,0,0)}
   for(const c of capsules){
     c.start.setFromMatrixPosition(c.a.matrixWorld)
     c.line.setFromMatrixPosition(c.b.matrixWorld).sub(c.start)
     c.len=Math.max(.0001,c.line.lengthSq())
   }
   for(const chain of chains){
     for(let k=0;k<=5;k++){
       const n=chain[k]
       if(n.b)n.rest.setFromMatrixPosition(n.b.matrixWorld)
       else n.rest.copy(chain[4].rest).multiplyScalar(2).sub(chain[3].rest)
       if(reset||!k){n.p.copy(n.rest);n.old.copy(n.rest)}
       else{
         // Carry most translational motion. A dash cannot stretch the coat across the street.
         n.p.addScaledVector(shift,1-.047*k)
         n.old.addScaledVector(shift,1-.047*k)
       }
     }
   }
   const steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps
   for(let sub=0;sub<steps;sub++){
     const drag=Math.exp(-8*h)*Math.min(2,h/prevH)
     for(const chain of chains)for(let k=1;k<=5;k++){
       const n=chain[k]
       diff.subVectors(n.p,n.old).multiplyScalar(drag)
       n.old.copy(n.p);n.p.add(diff)
       n.p.addScaledVector(tmp.subVectors(n.rest,n.p),h*h*(165-18*k))
       n.p.y-=5.8*h*h
     }
     for(let iter=0;iter<4;iter++){
       for(const [a,b,len] of edges){
         diff.subVectors(b.p,a.p).multiplyScalar(.33*(1-len/Math.max(1e-5,diff.length())))
         a.p.add(diff);b.p.sub(diff)
       }
       for(const chain of chains)for(let k=1;k<=5;k++){
         const a=chain[k-1],b=chain[k]
         diff.subVectors(b.p,a.p).multiplyScalar(1-a.length/Math.max(1e-5,diff.length()))
         if(k>1)a.p.addScaledVector(diff,.32)
         b.p.addScaledVector(diff,k>1?-.68:-1)
         diff.subVectors(b.p,b.rest).clampLength(0,.025+k*.076)
         b.p.copy(b.rest).add(diff)
         for(const c of capsules){
           rel.subVectors(b.p,c.start)
           rel.addScaledVector(c.line,-T.MathUtils.clamp(rel.dot(c.line)/c.len,0,1))
           const d=rel.lengthSq()
           if(d<c.r*c.r&&d>1e-10)b.p.addScaledVector(rel,c.r/Math.sqrt(d)-1)
         }
       }
     }
     if(h>0)prevH=h
   }
   // Convert constrained directions back to local rotations without touching
   // authored translations or introducing nonuniform scale on the deform bones.
   waist.getWorldQuaternion(basis)
   for(const chain of chains){
     wanted.copy(basis)
     for(let k=0;k<5;k++){
       const n=chain[k],b=n.b
       inv.copy(wanted).invert()
       axis.subVectors(chain[k+1].p,n.p).normalize().applyQuaternion(inv)
       delta.setFromUnitVectors(tmp.copy(n.dir).applyQuaternion(n.q),axis)
       b.quaternion.copy(delta).multiply(n.q).normalize()
       wanted.multiply(b.quaternion)
     }
   }
   waist.updateMatrixWorld(true)
 }
 return {step,chains}
}

