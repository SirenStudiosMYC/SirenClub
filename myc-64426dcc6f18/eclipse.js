import * as T from './three.js'

// IDs are stable across the HUD, animation logic, warning fields and enemy wardrobe.
export const curses=[
 [0x68dbff,'Fulminante','Stormcaller'],
 [0x8aff47,'Nigromante','Necromancer'],
 [0xffcf36,'Aturdidor','Thunderclap'],
 [0xff5875,'Saltador','Skyripper'],
 [0xff32ed,'Acechador','Latchling'],
 [0x64fff2,'Escarcha','Frostbinder'],
 [0xff501d,'Incendiario','Cinderborn'],
 [0x9450ff,'Silenciador','Null mage']
]
export function eclipse(parent,terrain){
 const max=154, tau=Math.PI*2, matBank=new WeakMap()
 // Hue is applied in the textile pass, with the original face, stitching and weave still visible.
 function dress(a,kind){
  a.model.traverse(o=>{
   if(!o.isSkinnedMesh||/Ember/i.test(o.material.name))return
   const src=o.userData.originalPlush??=o.material
   if(kind<0||a.prism){o.material=src;return}
   if(!matBank.has(src))matBank.set(src,new Map())
   const shelf=matBank.get(src)
   if(!shelf.has(kind)){
    const m=src.clone(),dye=new T.Color(curses[kind][0])
    m.onBeforeCompile=s=>{
     src.onBeforeCompile(s)
     s.uniforms.ink={value:dye}
     s.fragmentShader='uniform vec3 ink;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'float cloth=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));',
      'float warmth=diffuseColor.g/(diffuseColor.r+.0001);',
      'float skinMask=smoothstep(.23,.39,warmth)*(1.-smoothstep(.9,1.,warmth))*smoothstep(.18,.47,diffuseColor.r);',
      'diffuseColor.rgb=mix(ink*(.045+cloth*1.48),diffuseColor.rgb,.12+.71*skinMask);'
     ].join('\n')).replace('#include <opaque_fragment>','outgoingLight+=ink*(.015+.085*cloth+.35*rim);\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey=()=> 'eclipse-plush-v1'
    shelf.set(kind,m)
   }
   o.material=shelf.get(kind)
  })
 }
 // Two ribbons of smoke, rising cinders and an orbiting broken seal, batched for the horde.
 const pos=[],uv=[],type=[],ix=[]
 function point(a,h,j,k,r){pos.push(Math.cos(a)*r,h,Math.sin(a)*r);uv.push(a/tau,j);type.push(k)}
 function strip(steps,vertex){
  let offset=type.length
  for(let i=0;i<=steps;i++){
   for(let j=0;j<2;j++)vertex(i/steps,j)
   if(i<steps){let k=offset+2*i;ix.push(k,k+1,k+2,k+1,k+3,k+2)}
  }
 }
 strip(45,(f,j)=>point(tau*f,.055,j,0,.39+.31*j))
 for(let l=1;l<=2;l++)strip(42,(f,j)=>point(tau*f,.04+.38*j,j,l,.42+.18*j))
 for(let n=0;n<12;n++)strip(1,(f,j)=>point(tau*n/12+.039*f,.92*j,j,3+n,.59+.086*Math.cos(n)))
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('band',new T.Float32BufferAttribute(type,1))
 g.setIndex(ix)
 const clock={value:0}
 const material=new T.ShaderMaterial({uniforms:{clock},transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'uniform float clock;attribute float band;varying vec3 ink;varying vec2 u;varying float kind;void main(){kind=band;u=uv;ink=instanceColor;vec3 p=position;float seed=instanceMatrix[3].x*.17+instanceMatrix[3].z*.21;float a=6.283185*uv.x;float t=clock+seed; if(band<.5){u.x+=.09*t;}else if(band<2.5){p.y+=.13*(band-1.)+.11*sin(3.*a+t*3.)+.07*cos(a*7.-t*4.)+.24*uv.y;u.x+=t*(band<1.5?.35:-.29);}else{float v=fract(.65*t+band*.618);p.y=.07+1.23*v+.084*uv.y;p.xz*=1.+.21*sin(a+v*4.);u.x=v;}gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}',
 fragmentShader:'varying vec3 ink;varying vec2 u;varying float kind;void main(){float a=6.283185*u.x;float f;if(kind<.5){float r=u.y;f=.91*smoothstep(.9,1.,cos(25.*r))*(.68+.32*sin(9.*a))+.38*smoothstep(.78,.93,cos(18.*a-5.*r));}else if(kind<2.5){float v=.5+.32*sin(3.*a)+.18*sin(8.*a);f=(.18+.65*(1.-smoothstep(.0,.03,abs(u.y-.21))))*v*(1.-u.y);}else{f=sin(u.x*3.14159);}gl_FragColor=vec4(ink,f);}'} )
 material.forceSinglePass=true
 const swarm=new T.InstancedMesh(g,material,max),m=new T.Matrix4(),c=new T.Color()
 swarm.setColorAt(0,c);swarm.instanceMatrix.setUsage(T.DynamicDrawUsage);swarm.frustumCulled=false;swarm.count=0;parent.add(swarm)
 // Hard-edged fragments orbit each elite. Silhouettes remain distinct in monochrome.
 const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),max*16)
 shards.count=0
 const piece=new T.Object3D(),accent=new T.Color(),shade=new T.Color(),glint=new T.Color(0xfafcff)
 shards.frustumCulled=false;shards.instanceMatrix.setUsage(T.DynamicDrawUsage);shards.setColorAt(0,accent);parent.add(shards)
 // Batched enamel pauldrons, funeral robes and hollow seals, shared by all rigs.
 function gear(geometry,n,mat){
  const g=new T.InstancedMesh(geometry,mat,n*max)
  g.frustumCulled=false;g.instanceMatrix.setUsage(T.DynamicDrawUsage);g.setColorAt(0,accent)
  g.count=0;parent.add(g);return g
 }
 const mail=new T.MeshStandardMaterial({metalness:.46,roughness:.29})
 const robe=gear(new T.CylinderGeometry(.58,1,1,16,1,false),2,mail)
 const plate=gear(new T.SphereGeometry(1,12,8),4,mail)
 const seal=gear(new T.TorusGeometry(1,.094,6,22),3,new T.MeshBasicMaterial({toneMapped:false}))
 const fittings=[robe,plate,seal]
 let count=0
 function insignia(a,time){
  const body=a.height*a.group.scale.x/a.size,p=a.p,yaw=a.model.rotation.y
  const sin=Math.sin(yaw),cos=Math.cos(yaw),t=time+a.age*.39
  accent.setHex(curses[a.kind][0]);shade.copy(accent).multiplyScalar(.098)
  function tip(x,y,z,w,h,tilt,bright=false){
   const s=body
   piece.position.set(p.x+s*(x*cos+z*sin),p.y+s*y,p.z+s*(z*cos-x*sin))
   piece.rotation.set(0,yaw,tilt,'YXZ');piece.scale.set(s*w*.54,s*h*(a.boss?1:.64),s*w*.54);piece.updateMatrix()
   shards.setMatrixAt(count,piece.matrix)
   shards.setColorAt(count++,bright?accent:shade)
  }
  function fit(g,x,y,z,w,h,d,tilt,shadeFactor=1,horizontal=false){
   const s=body
   piece.position.set(p.x+s*(x*cos+z*sin),p.y+s*y,p.z+s*(z*cos-x*sin))
   piece.rotation.set(horizontal?Math.PI/2:0,yaw,tilt,'YXZ')
   piece.scale.set(s*w*.74,s*h*.77,s*d*.74);piece.updateMatrix()
   g.setMatrixAt(g.count,piece.matrix)
   glint.copy(accent).multiplyScalar(shadeFactor)
   g.setColorAt(g.count++,glint.multiplyScalar(.77))
  }
  if(!a.boss){
   if(a.kind===1||a.kind===7){
    const w=a.kind===1?.47:.37
    fit(robe,0,.241,.043,w,.425,w*.85,0,.082)
    fit(robe,0,.081,.043,w*1.022,.079,w*.852,0,.72)
    fit(seal,0,.448,.032,.285,.269,.21,0,1,true)
    if(a.kind===7){
     fit(seal,0,.65,.25,.55,.542,.191,0,.76)
     fit(seal,0,.65,.246,.505,.494,.165,0,.5)
    }
   }
   if(a.kind===4)for(const j of [-1,1]){
    fit(plate,.356*j,.178,-.345,.155,.127,.194,0,.26)
   }
   if(a.kind===6){
    fit(plate,0,.54,.12,.48,.307,.32,0,.21)
    fit(seal,0,.953,.072,.337,.332,.22,0,.94,true)
   }
   for(const side of [-1,1]){
    if(a.kind===2){
     fit(plate,.341*side,.526,.016,.211,.214,.243,-side*.27,.54)
     fit(plate,.43*side,.345,-.156,.186,.164,.22,0,.20)
     fit(seal,.43*side,.342,-.333,.112,.114,.3,0)
    }
    if(a.kind===0){
     fit(seal,.545*side,.811,-.065,.149,.17,.26,0,.97)
     fit(plate,.281*side,.487,.065,.123,.213,.225,side*.45,.22)
    }
    if(a.kind===5) fit(plate,.319*side,.48,.068,.204,.24,.154,side*.36,.33)
    if(a.kind===3) fit(plate,.31*side,.49,.135,.079,.18,.105,-side*.68,.23)
   }
  }
  if(a.boss){
   // A segmented crown, two horns and a pair of flared pauldrons.
   for(let j=0;j<7;j++){
    const v=(j-3)*.107
    tip(v,1.06+.025*Math.sin(t*3+j),-.1,.052,j===3?.19:.105,-v*1.32,j%2===0)
   }
   for(const s of [-1,1]){
    tip(.31*s,.89,.03,.067,.245,-s*.54)
    tip(.434*s,1.098,.03,.043,.116,-s*.31,true)
    tip(.325*s,.525,.01,.11,.26,-s*.97)
    tip(.50*s,.65,0,.057,.16,-s*.91,true)
   }
  }else if(a.kind===1){
   // Floating staff, forked tips, orbiting wisps.
   tip(.58,.605,-.12,.053,.67,.032)
   for(const s of [-1,1])tip(.58+.092*s,1.14,-.12,.051,.158,-s*.54,true)
   tip(.58,1.29+.06*Math.sin(5*t),-.12,.089,.132,0,true)
   for(let i=0;i<6;i++){
    const f=i*tau/6+t
    tip(-.43+.23*Math.cos(f),.92+.23*Math.sin(f),.12,.046,.093,-f,i%2===0)
   }
  }else if(a.kind===7){
   for(let i=0;i<7;i++){
    const f=t*.93+i*tau/7
    tip(Math.sin(f)*.51,.66+.36*Math.cos(f),.19,.048,i%2?.14:.25,-f,i%2===0)
   }
  }else for(const s of [-1,1]){
   const wing=(j,x,y,tilt,h)=>tip(s*x,y,.13+j*.045,.055,h,s*tilt,j%2===0)
   switch(a.kind){
    case 0:wing(1,.38,.87,-.64,.22);wing(0,.51,1.03,-.39,.144);wing(2,.42,.82,1.08,.105)
     tip(.59*s,.95,-.09,.057,.24,-.5*s,true);tip(.56*s,.77,-.09,.044,.113,1.15*s,true);tip(.54*s,.64,-.09,.05,.18,-.56*s,true);break
    case 2:wing(1,.48,.55,-1.22,.21);wing(2,.42,.61,-1.25,.17);tip(.52*s,.53,.08,.132,.133,0);break
    case 3:for(let j=0;j<4;j++)wing(j,.382+.05*j,.74-.073*j,-.73-.15*j,.344-.032*j);break
    case 4:for(let j=0;j<3;j++)tip(s*(.38+j*.062),.245+.053*j,-.335,.051,.265,1.02*s,j===2);break
    case 5:for(let j=0;j<5;j++)wing(j,.24+.088*j,.82-j*.047,-.24*j,.41-.041*j);break
    case 6:for(let j=0;j<4;j++)wing(j,.24+.045*j,.86-.06*j,-.21*j,.225+.077*Math.cos(j*3+5*t));break
   }
  }
 }


 function paint(actors,time){
  count=0;for(const g of fittings)g.count=0
  clock.value=time;let i=0
  for(const a of actors){
   if(a.hp<=0||a.kind<0||i>=max||!a.group.visible)continue
   insignia(a,time)
   const size=a.group.scale.x*(a.id==='Tinky'?1.73:1)*(a.intent?1.23:1)
   m.makeScale(size,size,size);m.setPosition(a.p.x,a.p.y+.008,a.p.z)
   swarm.setMatrixAt(i,m);swarm.setColorAt(i++,c.setHex(curses[a.kind][0]).multiplyScalar(a.intent?2.8:1.35))
  }
  for(const g of fittings)if(g.count){g.instanceMatrix.needsUpdate=g.instanceColor.needsUpdate=true}
  shards.count=count;if(count){shards.instanceMatrix.needsUpdate=true;shards.instanceColor.needsUpdate=true}
  swarm.count=i;swarm.visible=i>0
  if(i){swarm.instanceMatrix.needsUpdate=true;swarm.instanceColor.needsUpdate=true}
 }
 const disc=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
 const hazards=[]
 function mark(p,r,color,life,persistent=false){
  const mat=new T.ShaderMaterial({uniforms:{ink:{value:new T.Color(color)},age:{value:0},clock,pool:{value:+persistent}},
   transparent:true,depthWrite:false,
   vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 u;uniform float age,clock,pool;uniform vec3 ink;void main(){float d=length(u);if(d>1.)discard;float a=atan(u.y,u.x);float runes=smoothstep(.84,.93,cos(16.*a+clock*1.4-4.*d));float ring=smoothstep(.962,.98,d)+step(.86,d)*runes;float fill=1.-smoothstep(.0,.03,abs(d-age));float fire=pow(abs(sin(14.*d+cos(a*4.+clock*3.)-clock*7.)),4.);float f=ring+mix(fill,pool*fire,pool);gl_FragColor=vec4(ink*(.47+1.34*f)+vec3(.28*f),(.23+.71*f+.14*pool)*mix(1.,1.-smoothstep(.84,1.,age),pool));}'})
  const obj=new T.Mesh(disc,mat)
  obj.position.copy(p);obj.position.y=terrain(p)+.081;obj.scale.setScalar(r);parent.add(obj)
  const item={obj,age:0,life}
  hazards.push(item)
  return item
 }
 function tick(dt){
  for(let i=hazards.length-1;i>=0;i--){
   const h=hazards[i]
   if((h.age+=dt)>=h.life){h.obj.removeFromParent();h.obj.material.dispose();hazards.splice(i,1)}
   else h.obj.material.uniforms.age.value=h.age/h.life
  }
 }
 return {dress,paint,mark,tick,clear(){tick(Infinity);for(const g of fittings)g.count=0;swarm.count=shards.count=0}}
}

