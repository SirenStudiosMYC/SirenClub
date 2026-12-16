import * as T from './three.js'
// Six rigid, UV-preserving pieces per rig. Split by weighted triangle vote once,
// then launch from the actual animated joint matrices at the contact frame.
export function createRupture(parent,floor,mobile){
 const layouts=new Map(),flying=[],paint=[],limit=mobile?38:78,max=mobile?350:920
 const color=new T.Color(),temp=new T.Object3D(),v=new T.Vector3(),sq=new T.Vector3(),rand=Math.random
 const blood=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x870019,roughness:.35,emissive:0x200002}),max)
 blood.count=0;blood.frustumCulled=false;blood.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(blood)
 function layout(skin){
  if(layouts.has(skin.geometry))return layouts.get(skin.geometry)
  const g=skin.geometry,{position,uv,normal,skinIndex,skinWeight}=g.attributes,bones=skin.skeleton.bones
  const zones=bones.map(({name})=>{
   const left=/Left|_l$/.test(name)
   if(/head|antenna|neck/i.test(name))return 1
   if(/arm|shoulder|hand|finger|clavicle|thumb|index|middle|ring|pinky/i.test(name))return left?2:3
   if(/leg|foot|toes|thigh|calf|ball/i.test(name))return left?4:5
   return 0
  })
  const parts=Array.from({length:6},()=>[]),weights=new Float32Array(6)
  for(let i=0;i<g.index.count;i+=3){
   weights.fill(0)
   for(let k=i;k<i+3;k++){
    const n=g.index.getX(k)*4
    for(let j=n;j<n+4;j++)weights[zones[skinIndex.array[j]]]+=skinWeight.array[j]
   }
   const zone=weights.indexOf(Math.max(...weights))
   parts[zone].push(g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2))
  }
  const mat=new T.MeshStandardMaterial({vertexColors:!!g.attributes.color,map:skin.material.map,color:skin.material.color,roughness:.77,side:T.DoubleSide})
  const meshes=parts.map((tri,i)=>{
   if(!tri.length)return
   const j=zones.indexOf(i),matrix=new T.Matrix4().multiplyMatrices(skin.skeleton.boneInverses[j],skin.bindMatrix)
   const chunk=new T.BufferGeometry()
   if(g.attributes.color)chunk.setAttribute('color',g.attributes.color)
   chunk.setAttribute('position',position.clone());chunk.setAttribute('normal',normal.clone());chunk.setAttribute('uv',uv);chunk.setIndex(tri);chunk.applyMatrix4(matrix)
   const box=new T.Box3()
   for(const vertex of tri)box.expandByPoint(v.fromBufferAttribute(chunk.attributes.position,vertex))
   const center=box.getCenter(new T.Vector3()),radius=Math.max(.065,.41*Math.min(...box.getSize(v).toArray()))
   chunk.translate(-center.x,-center.y,-center.z)
   return {j,chunk,center,radius,mat}
  }).filter(Boolean)
  layouts.set(g,meshes);return meshes
 }
 function body(a){
  let skin=null
  a.model.traverse(o=>{if(o.isSkinnedMesh&&(!skin||o.geometry.attributes.position.count>skin.geometry.attributes.position.count))skin=o})
  return skin
 }
 function spurt(a,source,burst=false){
  const count=burst?(a.boss?128:mobile?42:79):mobile?8:15
  if(paint.length+count>max)paint.splice(0,paint.length+count-max)
  const h=a.height||1.65,k=a.boss?2.15:1
  for(let i=0;i<count;i++){
   const theta=rand()*Math.PI*2,speed=(.3+rand()**2*(burst?6.6:3))*k
   const vel=new T.Vector3(Math.cos(theta)*speed,rand()*5.9*k-.65,Math.sin(theta)*speed)
   vel.addScaledVector(v.copy(a.p).sub(source).setY(0).normalize(),rand()*2.6)
   const p=a.p.clone();p.y+=h*(burst?.15+.66*rand():.55)
   paint.push({p,vel,size:(.009+rand()**2*.049)*k,life:4+rand()*4,yaw:theta,rest:false})
  }
 }
 function breakApart(a,source){
  spurt(a,source,true)
  const skin=body(a);if(!skin)return
  a.group.updateWorldMatrix(true,true)
  for(const {j,chunk,center,radius,mat} of layout(skin)){
   if(flying.length>=limit)flying.shift().obj.removeFromParent()
   const obj=new T.Mesh(chunk,mat),joint=skin.skeleton.bones[j]
   joint.matrixWorld.decompose(obj.position,obj.quaternion,obj.scale)
   obj.position.copy(center).applyMatrix4(joint.matrixWorld)
   const speed=a.boss?1.6:1,vel=obj.position.clone().sub(a.p).setY(0).normalize().multiplyScalar((1.2+rand()*3.1)*speed)
   vel.addScaledVector(v.copy(a.p).sub(source).setY(0).normalize(),1.4);vel.y=(2+rand()*4.9)*speed
   parent.add(obj)
   flying.push({obj,vel,base:obj.scale.clone(),radius:radius*Math.abs(obj.scale.y),spin:new T.Vector3(rand()-.5,rand()-.5,rand()-.5).normalize(),life:2.4+rand(),roll:6+rand()*7})
  }
 }
 function tick(dt){
  for(let i=flying.length-1;i>=0;i--){
   const f=flying[i],o=f.obj
   if((f.life-=dt)<=0){o.removeFromParent();flying.splice(i,1);continue}
   f.vel.y-=18*dt;o.position.addScaledVector(f.vel,dt);o.rotateOnAxis(f.spin,dt*f.roll)
   const scale=Math.min(1,f.life*2),base=floor(o.position)+f.radius*scale
   if(o.position.y<base){o.position.y=base;f.vel.y=Math.abs(f.vel.y)*.31;f.vel.x*=.68;f.vel.z*=.68;f.roll*=.62}
   o.scale.copy(f.base).multiplyScalar(scale)
  }
  let n=0
  for(let i=paint.length-1;i>=0;i--){
   const d=paint[i]
   if((d.life-=dt)<=0){paint[i]=paint[paint.length-1];paint.pop();continue}
   if(!d.rest){
    d.vel.y-=16*dt;d.p.addScaledVector(d.vel,dt)
    const y=floor(d.p)+.016
    if(d.p.y<=y){d.p.y=y;d.rest=true;d.size*=.64+rand()*.86}
   }
   temp.position.copy(d.p)
   if(d.rest){temp.rotation.set(0,d.yaw,0);temp.scale.set(3.45,.16,2.24)}
   else {temp.quaternion.setFromUnitVectors(sq.set(0,1,0),v.copy(d.vel).normalize());temp.scale.set(.78,2.42,.78)}
   temp.scale.multiplyScalar(d.size*Math.min(1,d.life));temp.updateMatrix();blood.setColorAt(n,color.setScalar(d.rest?.34:.86));blood.setMatrixAt(n++,temp.matrix)
  }
  blood.count=n;if(n){blood.instanceMatrix.needsUpdate=true;blood.instanceColor.needsUpdate=true}
 }
 function clear(){for(const f of flying)f.obj.removeFromParent();paint.length=flying.length=blood.count=0}
 return {spurt,breakApart,tick,clear}
}
