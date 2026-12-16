import * as T from './three.js'
const V=(...x)=>new T.Vector3(...x), smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
export const castSeconds=220/68, impactTime=107/68
// Umbra's authored grip is the origin. Local Y runs toward the crown, X toward the cutting edge.
export function fitUmbra(hero,object,katana=false){
 const socket=k=>hero.model.getObjectByName(k)
 const arms=[socket("RightArm"),socket("LeftArm")],rotation=new T.Quaternion(),parentQ=new T.Quaternion()
 const grip=socket('grip_r'),head=socket('Head'),spine=socket('Spine2'),top=socket('HeadTop_End')
 const basis=new T.Matrix4(),f=V(),r=V(),up=V(0,1,0),axis=V(),edge=V(),side=V(),back=V(),temp=V(),hand=V(),centre=V(),chest=V(),q=new T.Quaternion()
 function clear(point,radius){
  // Steer onto the tangent of the animated head or torso instead of passing through it.
  const to=temp.copy(point).sub(object.position),d=to.length()
  if(d<.001||d>1.48)return
  to.divideScalar(d)
  const dot=to.dot(axis),s=Math.min(.995,radius/d),c=Math.sqrt(1-s*s)
  if(dot<=c)return
  axis.addScaledVector(to,-dot)
  if(axis.lengthSq()<.001)axis.copy(r).addScaledVector(to,-r.dot(to))
  axis.normalize().multiplyScalar(s).addScaledVector(to,c).normalize()
 }
 return function fit(stow,phase,move,scale,ground,attack){
  spine.getWorldPosition(chest);head.getWorldPosition(centre);if(top)centre.lerp(top.getWorldPosition(temp),.48)
  hero.model.getWorldQuaternion(qWorld)
  f.set(0,0,-1).applyQuaternion(qWorld);r.crossVectors(f,up).normalize()
  // Both hands stay on the haft while the shoulders extend on the downstroke.
  const reach=.83*smooth(phase,.449,.485)*(1-smooth(phase,.537,.69))
  if(reach>0)for(const arm of arms){
   arm.parent.getWorldQuaternion(parentQ).invert()
   rotation.setFromAxisAngle(temp.copy(r).applyQuaternion(parentQ),reach)
   arm.quaternion.premultiply(rotation)
  }
  grip.getWorldPosition(hand);grip.getWorldQuaternion(q)
  axis.set(0,1,0).applyQuaternion(q)
  object.position.copy(hand)
  if(move)axis.lerp(temp.copy(f).multiplyScalar(.74).addScaledVector(r,.37).addScaledVector(up,.87).normalize(),.9).normalize()
  const slam=phase>=0?smooth(phase,.27,.38)*(1-smooth(phase,.65,.82)):0
  if(slam>0){
   const theta=1.82-2.48*smooth(phase,.395,.482)+.48*smooth(phase,.545,.675)
   temp.copy(f).multiplyScalar(Math.cos(theta)).addScaledVector(up,Math.sin(theta)).addScaledVector(r,.085).normalize()
   axis.lerp(temp,slam).normalize()
  }
  if(stow>0){
   back.copy(chest).addScaledVector(up,-.375).addScaledVector(f,-.338).addScaledVector(r,.23)
   object.position.lerp(back,stow).addScaledVector(r,Math.sin(stow*Math.PI)*.38)
   axis.lerp(temp.copy(up).multiplyScalar(.73).addScaledVector(r,-.76).addScaledVector(f,-.16).normalize(),stow).normalize()
  }
  for(let j=0;j<2;j++){
   clear(chest,.235)
   clear(centre,.224+.086*scale)
  }
  // Protect the back end too as the hands return past the cheek.
  if(centre.distanceToSquared(object.position)<.48){
   axis.negate();clear(centre,.21);axis.negate()
  }
  // Sweep the blade over the shoulder, rotate it down during descent and slide the grip on contact.
  edge.copy(f).multiplyScalar(axis.y).addScaledVector(up,-axis.dot(f))
  if(edge.lengthSq()<.003)edge.copy(up).negate()
  edge.normalize()
  if(!attack)edge.addScaledVector(r,(move?1.27:.92)*(1-slam)*(1-stow))
  if(stow>0)edge.lerp(temp.copy(r).multiplyScalar(-.73).addScaledVector(up,-.76),stow)
  side.crossVectors(edge,axis).normalize();edge.crossVectors(axis,side).normalize()
  if(slam>0&&axis.y<-.055){
   const low=object.position.y+scale*(katana?axis.y-.084*edge.y:Math.min(.757*axis.y+.281*edge.y,.595*axis.y+.30*edge.y))
   if(low<ground+.012)object.position.addScaledVector(axis,-Math.min(.247*(1-smooth(phase,.64,.735)),(ground+.012-low)/-axis.y))
  }
  basis.makeBasis(edge,axis,side);object.quaternion.setFromRotationMatrix(basis)
  object.scale.setScalar(scale)
 }
}
const qWorld=new T.Quaternion()
export function disperse(hero,scene,mobile){
 const phase={value:0},parts=[],n=mobile?380:790,position=new Float32Array(n*3),rgb=new Float32Array(n*3)
 const vertex=V(),color=new T.Color(),geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(position,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('color',new T.BufferAttribute(rgb,3))
 const cinders=new T.Points(geo,new T.PointsMaterial({size:.043,transparent:true,opacity:1,depthWrite:false,vertexColors:true}))
 cinders.frustumCulled=false;scene.add(cinders)
 hero.group.updateMatrixWorld(true)
 hero.model.traverse(o=>{
  if(!o.isSkinnedMesh)return
  o.skeleton.update()
  const m=o.material.clone(),old=o.material.onBeforeCompile
  m.onBeforeCompile=s=>{
   old.call(m,s)
   s.uniforms.fadeAsh=phase
   s.vertexShader='varying vec3 ashPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nashPos=position;')
   s.fragmentShader='uniform float fadeAsh; varying vec3 ashPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 pa=ashPos*19.;
    float r=fract(sin(dot(floor(pa),vec3(11.72,42.92,74.56)))*4375.23);
    float q=fract(sin(dot(floor(pa*4.2),vec3(17.51,33.74,69.15)))*3549.31);
    float a=.07+.38*clamp(ashPos.y*.535,0.,1.)+.35*r+.16*q-fadeAsh;
    if(a < 0.) discard;
    outgoingLight=mix(outgoingLight,vec3(.025,.016,.022),smoothstep(.0,.32,fadeAsh)*.8);
    outgoingLight+=vec3(4.1,.6,.06)*(1.-smoothstep(.01,.10,a))*smoothstep(.0,.18,fadeAsh);
    #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'myc-ash'
  o.material=m;o.castShadow=false;parts.push(o)
 })
 const count=parts.reduce((a,p)=>a+p.geometry.attributes.position.count,0)
 const grains=Array.from({length:n},(_,i)=>{
  let k=Math.floor(Math.random()*count),o=parts[0]
  for(const p of parts){o=p;if(k<p.geometry.attributes.position.count)break;k-=p.geometry.attributes.position.count}
  vertex.fromBufferAttribute(o.geometry.attributes.position,k)
  const when=.07+clamp(vertex.y*.2,0,.38)+Math.random()*.35
  o.applyBoneTransform(k,vertex);o.localToWorld(vertex)
  return {p:vertex.clone(),when,life:.32+Math.random()*.42,k:Math.random()*6.28,v:.32+Math.random()*1.1}
 })
 return t=>{
  phase.value=clamp(t/1.12,0,1)
  hero.shadow.material.opacity=.8*(1-phase.value)
  for(const s of hero.shadow.userData.soles)s.decal.material.opacity*=1-phase.value
  if(t>=1.12)hero.group.visible=false
  let active=0
  for(const a of grains){
   const u=(t-a.when)/a.life
   if(u<=0||u>=1)continue
   const ang=a.k+u*3.7,k=u*(.16+.15*a.v)
   pos.setXYZ(active,a.p.x+Math.cos(ang)*k+u*u*.29,a.p.y+u*a.v,a.p.z+k*Math.sin(ang))
   color.setHex(a.k<2.36?0xff6929:0x988f93).multiplyScalar((a.k<2.36?4.6:1.3)*(1-u)**2)
   color.toArray(rgb,3*active++)
  }
  geo.setDrawRange(0,active);pos.needsUpdate=geo.attributes.color.needsUpdate=true
  cinders.material.opacity=1-smooth(t,1.1,1.62)
  if(t>1.66)cinders.visible=false
 }
}