import * as T from './three.js'
const V=(...p)=>new T.Vector3(...p),rand=Math.random
const dyes=[[0x00def9,0xff4182,0x9477f1],[0x55dc94,0xf6a46c,0x7ccee9],[0x09e7ca,0xec9fff,0xffc75c],[0xb16cff,0x4e89ff,0xff52c0],[0xf8615c,0xffb836,0x8d49ff],[0xff4314,0xcd9969,0xab4475]]
const stamp={value:0}
export function variant(actor,area,seq,boss){
 const prism=boss||seq%7===3
 actor.prism=prism;actor.variant=dyes[area][seq%3]
 if(!actor.dye){
  const dye=actor.dye={value:new T.Color()},rain=actor.rain={value:0}
  actor.model.traverse(o=>{
   if(!o.isSkinnedMesh||/eye/i.test(o.material.name))return
   const m=o.material.clone(),old=o.material.onBeforeCompile
   m.onBeforeCompile=s=>{
    old.call(m,s)
    Object.assign(s.uniforms,{dye,rain,stamp})
    s.vertexShader='varying float altitude;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\naltitude=(modelMatrix*vec4(transformed,1.)).y;')
    s.fragmentShader='varying float altitude;uniform float rain,stamp;uniform vec3 dye;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 c0=diffuseColor.rgb;
    float vmax=max(c0.r,max(c0.g,c0.b));
    float sat=vmax-min(c0.r,min(c0.g,c0.b));
    float skin=step(.92*c0.g,c0.r)*step(1.05*c0.b,c0.g)*step(.39*c0.r,c0.b);
    float weight=smoothstep(.05,.24,sat/max(.025,vmax))*smoothstep(.003,.029,vmax)*(1.-skin*.98);
    vec3 hue=.52+.48*cos(6.283*(altitude*.64+stamp*.23+vec3(0.,.667,.333)));
    diffuseColor.rgb=mix(c0,1.64*vmax*mix(dye,hue*hue,rain),weight*.99);`)
   }
   m.customProgramCacheKey=()=>'nova-chroma'
   o.material=m
  })
 }
 actor.dye.value.setHex(actor.variant);actor.rain.value=+prism
}
export function panorama(raw,maps){
 const n=raw.length/5,coords=new Float32Array(n*3),uv=new Float32Array(n*2)
 for(let i=0;i<n;i++){
  for(let a=0;a<3;a++)coords[3*i+a]=raw[5*i+a]/200
  uv[i*2]=(raw[5*i+3]&65535)/65535;uv[i*2+1]=(raw[5*i+4]&65535)/65535
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(coords,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:maps.city,emissive:0xffffff,emissiveMap:maps.radiance,emissiveIntensity:2.45,roughness:.76,metalness:.12,side:T.DoubleSide})
 return new T.Mesh(geo,mat)
}
export function kindle(scene,mobile,blade,sword){
 const N=mobile?620:1900,geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(N*3),3),col=new T.BufferAttribute(new Float32Array(N*3),3),spec=new T.BufferAttribute(new Float32Array(N*4),4)
 for(const [key,a] of [['position',pos],['shade',col],['fx',spec]])geo.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{px:{value:720}},
 vertexShader:`attribute vec4 fx;attribute vec3 shade;uniform float px;varying vec4 info;varying vec3 ink;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);info=fx;ink=shade;gl_Position=projectionMatrix*p;gl_PointSize=clamp(px*projectionMatrix[1][1]*.5*fx.x/max(.2,-p.z),1.,138.);}`,
 fragmentShader:`varying vec4 info;varying vec3 ink;
 void main(){
  vec2 p=gl_PointCoord-.5;float f=info.y;float a=info.w;
  if(info.z>.5){
   float h=1.-gl_PointCoord.y;
   p.x+=h*(sin(h*8.+a)+.4*sin(17.*h-a))*.112;
   p.x*=1.1+1.8*h;
   float r=dot(p,p);float hot=exp(-19.*r);
   vec3 fire=mix(vec3(1.,.047,.002),vec3(1.,.87,.27),hot*(1.-f)*1.32);
   gl_FragColor=vec4(fire,smoothstep(.0,.65,hot)*pow(1.-f,1.52)*.44);
  }else{
   p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
   float d=dot(p,p);float core=exp(-p.x*p.x*16.-p.y*p.y*238.);
   gl_FragColor=vec4(ink+core*.47,(core+.19*exp(-d*14.))*(1.-f*f));
  }
 }`})
 const pts=new T.Points(geo,mat);pts.frustumCulled=false;scene.add(pts)
 pts.onBeforeRender=r=>mat.uniforms.px.value=r.domElement.height
 const pool=Array.from({length:N},()=>({p:V(),v:V(),c:new T.Color(),life:0}))
 let index=0,credit=0,heat=0
 const P=V(),Q=V()
 function emit(at,c,rise,power,size,life,fire=false){
  const s=pool[index++%N],a=rand()*6.28,d=power*Math.sqrt(rand())
  s.p.copy(at);s.v.set(Math.cos(a)*d,rise*(.24+.92*rand()),Math.sin(a)*d)
  s.ash=false;s.total=s.life=life;s.c.setHex(c);s.r=size;s.fire=fire;s.a=a
 }
 function burst(at,tint,strength=1){
  const n=Math.round((mobile?11:24)*strength)
  P.copy(at);P.y+=.65
  for(let i=0;i<n;i++)emit(P,i%4?tint:0xffd9a8,2.6+strength,1.7+strength*1.55,.062+rand()*.17,.22+rand()*.49)
 }
 // Actual sweep surface from consecutive animated blade transforms.
 const trail=new T.BufferGeometry(),strip=new T.BufferAttribute(new Float32Array(15*6),3),tri=[],rgb=[]
 for(let i=0;i<15;i++){
  if(i)tri.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)
  const f=(1-i/14)**2
  rgb.push(.05*f,.035*f,.015*f,f,.72*f,.43*f)
 }
 trail.setAttribute('position',strip);trail.setAttribute('color',new T.Float32BufferAttribute(rgb,3));trail.setIndex(tri)
 const tail=new T.Mesh(trail,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.59,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 tail.frustumCulled=false;scene.add(tail);tail.visible=false
 let history=0
 const light=new T.PointLight(0xff6518,0,3.4,2);scene.add(light)
 function tick(dt,time,combo,chain,alive,cut,ground,area){
  // Windblown ash follows the loaded caldera, without stacking lights.
  if(area===5&&dt>0&&!mobile){
   for(let i=0;i<4;i++){
    P.set(R(42),.1+rand()*2,ground+R(44))
    emit(P,0xff7930,2.35,.57,.04+rand()*.094,1.7+rand()*1.44)
    pool[(index-1)%N].ash=true
   }
  }
  stamp.value=time
  const level=combo<2?0:combo<5?1:combo<10?2:combo<20?3:4
  heat+=((alive&&chain>0?level:0)-heat)*(1-Math.exp(-dt*6))
  blade.updateMatrixWorld(true)
  const tip=blade.localToWorld(Q.set(sword?-.083:.27,sword?.99:.67,0))
  if(alive&&cut){
   strip.array.copyWithin(6,0,84)
   const base=blade.localToWorld(P.set(.02,.21,0))
   strip.setXYZ(0,base.x,base.y,base.z);strip.setXYZ(1,tip.x,tip.y,tip.z)
   history=Math.min(15,history+1);strip.needsUpdate=true;trail.setDrawRange(0,(history-1)*6);tail.visible=true
   tail.material.color.setHex(heat>.65?0xff8e34:sword?0xffcb67:0xbfe2ff)
  }else{tail.visible=false;history=0}
  light.intensity=alive&&heat>.02?heat*(.62+.18*Math.sin(39*time)):0;light.position.copy(tip)
  if(heat>.05&&alive){
   credit+=dt*(mobile?28:48)*heat
   while(credit>=1){
    credit--;const u=rand()
    blade.localToWorld(P.set(sword?-.073*u*u*u:.18+.09*Math.sin(u*3),sword?.22+u*.77:.39+u*.35,R(.041)))
    emit(P,0xff8d24,.76+heat*.39,.17+.048*heat,.14+.075*heat,.18+.089*heat,true)
    if(rand()<.23)emit(P,0xff8021,1.65,.69,.073,.34+rand()*.4)
   }
  }
  let n=0
  for(const s of pool){
   if((s.life-=dt)<=0)continue
   const t=1-s.life/s.total
   s.p.addScaledVector(s.v,dt)
   if(!s.fire&&!s.ash){
    s.v.y-=dt*11.3
    if(s.p.y<.018&&s.v.y<0){s.p.y=.02;s.v.y*=-.36;s.v.x*=.59;s.v.z*=.59}
   }
   pos.setXYZ(n,s.p.x,s.p.y,s.p.z);col.setXYZ(n,s.c.r,s.c.g,s.c.b)
   spec.setXYZW(n,s.r*(1-.53*t),t,+s.fire,s.a+(s.fire?time*10:t*2));n++
  }
  geo.setDrawRange(0,n);pos.needsUpdate=col.needsUpdate=spec.needsUpdate=true
 }
 function R(n){return n*(rand()-.5)}
 return {tick,burst,level:()=>heat,count:()=>geo.drawRange.count}
}
