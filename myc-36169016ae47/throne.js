import * as T from './three.js'

const TAU=Math.PI*2
function mist(group,map,color,w,opacity){
 const s=new T.Sprite(new T.SpriteMaterial({alphaMap:map,color,transparent:true,depthWrite:false,opacity}))
 s.scale.setScalar(w);group.add(s)
 return s
}
function beam(group,geometry,material,a,b,r){
 const m=new T.Mesh(geometry,material),d=b.clone().sub(a)
 m.position.lerpVectors(a,b,.5)
 m.scale.set(r,r,d.length())
 m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize())
 group.add(m);return m
}
function release(root){
 root.removeFromParent()
 const geo=new Set(),materials=new Set()
 root.traverse(o=>{if(o.isMesh)geo.add(o.geometry);if(o.material)materials.add(o.material)})
 for(const g of geo)g.dispose()
 for(const m of materials)m.dispose()
}
const V=(...p)=>new T.Vector3(...p)
export function hall(world,bank,maps,halo,extras){
 const stage=new T.Group(),chair=bank.Throne.scene.clone(),box=new T.BoxGeometry()
 world.add(stage,chair);stage.position.z=chair.position.z=6
 chair.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.material.emissiveMap=o.material.map;o.material.emissive.setRGB(.28,.18,.49)}})
 const dark=new T.MeshStandardMaterial({color:0x111025,roughness:.89,metalness:.09})
 const floor=new T.Mesh(box,dark);floor.scale.set(38,.15,23);floor.position.y=-.08;floor.receiveShadow=true;stage.add(floor)
 const wall=new T.Mesh(box,new T.MeshBasicMaterial({color:0x060317}));wall.scale.set(55,25,.2);wall.position.z=-6;stage.add(wall)
 const neon=[0x9c4aff,0x448cff,0xca59fe].map(color=>new T.MeshBasicMaterial({color,toneMapped:false}))
 for(let i=-11;i<=11;i++){
  const b=new T.Mesh(box,dark);b.scale.set(.94,10,.35);b.position.set(1.36*i,2,-5.76);stage.add(b)
  const x=b.position.x-.39
  beam(stage,box,neon[i%3?0:1],V(x,2-.39*Math.cos(i),-5.58),V(x,6,-5.58),.024)
 }
 for(let s of [-1,1])for(let j=0;j<4;j++)beam(stage,box,neon[j%2],V(s*(1.9+j*.34),.1,-4.7),V(s*(4.55+j*.34),4.64,-4.7),.026)
 for(const r of [1.21,1.29,2.38,1.19]){
  const ring=new T.Mesh(new T.TorusGeometry(r,.009,5,100),neon[r===1.21?0:1])
  ring.position.set(0,.97,-1.25);stage.add(ring)
  if(r===1.19){ring.position.set(0,.008,0);ring.rotation.x=Math.PI/2}
 }
 const clouds=Array.from({length:38},(_,i)=>mist(stage,maps.plume,[0x4c247a,0x163d6d,0x22133e][i%3],3.3+.48*(i%6),.62))
 // Model-space pupils sampled on each original face. Convert to the animated Head bind frame once.
 const eyes=[],silhouettes=[]
 const marks={Po:[.0627,.7276,-.119,.022],Dipsy:[.0638,.7935,-.116,.022],LaaLaa:[.0798,.934,-.148,.027],Tinky:[.1404,1.65,-.32,.047]}
 for(const [i,b] of extras.entries()){
  const head=b.model.getObjectByName('Head')
  let body
  b.model.traverse(o=>{if(o.isMesh){
   if(o.isSkinnedMesh&&!body)body=o
   const shade=new T.MeshBasicMaterial({map:o.material.map,color:new T.Color(.052,.047,.073)})
   silhouettes.push(shade);o.material=shade;o.castShadow=false
  }})
  const inverse=body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)]
  const [x,y,z,r]=marks[b.id]
  for(const sign of [-1,1]){
   const color=[0xff0736,0x169dff,0xc73aff,0xff1048][i]
   const eye=new T.Group(),core=new T.Mesh(new T.SphereGeometry(r,16,10),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(4.1),toneMapped:false}))
   core.scale.set(1.12,.59,.78);core.rotation.z=sign*.34
   const glare=halo(color,r*13,.91);glare.renderOrder=4;glare.position.z=-r*1.78
   const spark=halo(color,r*5.1,.96);spark.renderOrder=5;spark.scale.y=r*2.3;spark.position.z=-r*1.82
   eye.add(core,glare,spark);head.add(eye);eyes.push(eye)
   eye.position.set(x*sign,y,z-.006).applyMatrix4(body.bindMatrix).applyMatrix4(inverse)
   eye.quaternion.setFromRotationMatrix(new T.Matrix4().extractRotation(inverse))
  }
 }
 return {
  draw(a,t,show){
   // Obsidian's seated contact is at 0.51 m, the cushion is at 0.466 m.
   chair.visible=show;chair.scale.y=a.id==='Aureo'?.944:a.id==='Obsidian'?1.10:a.id==='AzureBunny'?1.045:1.035;chair.rotation.y=a.model.rotation.y-Math.PI
   for(const [i,cloud] of clouds.entries()){
    const A=i*2.4,side=i%2?1:-1
    cloud.position.set(side*(.59+i%13*.34)+.55*Math.sin(t*.36+A),.31+(i*73)%186*.01+.18*Math.sin(t*.54+A),-.72-i%6*.68)
    if(i<6)cloud.position.set(side*(1.34+i*.34+.23*Math.sin(t*.36+A)),.09,.64)
    if(i>=28){
     cloud.position.set(side*(1.26+i%5*.46)+.31*Math.sin(t*.36+A),.4+i%4*.24,-.95)
     cloud.scale.setScalar(3.45)
    }
    cloud.material.rotation=A+t*.067
   }
   for(const eye of eyes)eye.visible=show
  },
  close(){for(const eye of eyes)release(eye);release(stage);chair.removeFromParent();for(const m of silhouettes)m.dispose()}
 }
}
export function nightclub(world,map,touch){
 const stage=new T.Group();world.add(stage)
 const mistBank=Array.from({length:touch?28:46},(_,i)=>mist(stage,map,[0x7133a5,0x235895,0x613678][i%3],7.3+i%5,.87))
 return (t,zone,distance,area)=>{
  stage.position.z=-distance
  mistBank.forEach((m,i)=>{
   const s=i%2?1:-1,A=i*2.4,u=Math.sin(A+t*.36)
   m.material.color.setHex([0x7143bc,0x86b9ac,0x73c0cd,0x7137c1,0x375781,0x952712][area])
   m.material.opacity=area===1||area===2?.31:.73
   m.position.set(s*(area?14.7:zone?8.54:10.5)+1.75*Math.cos(A+t*.34),.72+(i*49%180)*.01+u*.37,(Math.floor(i/2)/(mistBank.length/2-1)-.5)*(zone?71:33.2)+u*1.52)
   if(!zone&&i<12)m.position.set((Math.floor(i/2)-2.5)*3.9+u*1.17,1.03+.64*u,s*15.5)
   m.material.rotation=A+t*.067
  })
 }
}
