import * as T from './three.js'

// Vesper / Tempest. A single depth-tested draw, including opaque cores, soft
// radiance and particles. The local time of every burst is tied to simulation.
export function createTempest({world,touch=false,cam,terrain}){
 const {sin,cos,abs,exp,sqrt,PI,max,min,floor,hypot}=Math, tau=PI*2
 const sat=x=>min(1,max(0,x)), ease=x=>1-(1-sat(x))**3
 const env=(x,life,rise=.08,fall=.32)=>min(sat(x/rise),sat((life-x)/fall))
 const sparks=0, line=1, streak=2, flame=3, glyph=4, pupil=5, sun=6, crystal=7,
       feather=8, petal=9, blade=10, rock=11, ember=12, rune=13, disk=14, dust=15
 const swatches=[
  [0x1d99ff,0x83ffff,0x994bff],[0xff4812,0xffd438,0xff1970],
  [0x38dafa,0xe6ffff,0x2d6fff],[0x8627ff,0xeb93ff,0x4964ff],
  [0x13e58c,0xcbff54,0x009fbe],[0xff2617,0xffb343,0xff393e],
  [0xffb337,0xfff8b3,0x7efbff],[0xe9093b,0xff808b,0xce175f],
  [0x3755ff,0xb3edff,0x8147ff],[0xff6113,0xffca45,0xf73112]
 ]
 // Atlas channels hold tinted energy, white-hot highlights and coverage.
 // A black core can obscure the background without a second render pass.
 function atlas(){
  const n=128,size=n*4, texels=new Uint8Array(size*size*4)
  const write=(cell,k,r,g=0,b=0)=>{
   let j=k+((cell&3)*n+(cell>>2)*size*n)*4
   texels[j]=sat(r)*255;texels[j+1]=sat(g)*255;texels[j+2]=sat(b)*255;texels[j+3]=255
  }
  for(let py=0;py<n;py++)for(let px=0;px<n;px++){
   const x=(px+.5)*2/n-1,y=(py+.5)*2/n-1,u=abs(x),v=abs(y),h=(y+1)/2
   const k=(py*size+px)*4,d=sqrt(x*x+y*y),a=Math.atan2(y,x),f=sat((1-d)*9)
   const glow=exp(-d*d*4.7)*f, tip=sin(PI*h), j=.5+.5*sin(7*a+13*d)*cos(12*a-4*d)
   write(sparks,k,glow*.33+exp(-d*9)+.53*(exp(-v*43)*(1-u)**2+exp(-u*43)*(1-v)**2),exp(-d*d*134))
   write(line,k,exp(-u*5)+.5*exp(-u*22),.94*exp(-u*u*870))
   write(streak,k,tip**.73*(exp(-u*4)+.6*exp(-u*16)),.94*tip*exp(-u*u*408))
   const flow=x+.14*sin(y*5)+.06*cos(y*10+3*x)
   const heat=sat(1-abs(flow)/max(.001,tip**.6*(.87-.51*h)))
   write(flame,k,heat*(.67+.33*sin(x*25+y*5)**2)+.24*glow,heat**3*(1-h)**2)
   // Interlocking diamond with a split spearhead. Repeated along the seal.
   const chevron=min(abs(u+v*.63-.55),abs(v-.73)+u*.22,abs(u*1.2-v+.05)+max(0,u-.22),abs(v-.58)+.08)
   write(glyph,k,exp(-chevron*7)+exp(-abs(v-.83)*22),.54*exp(-chevron*32)+exp(-abs(v-.83)*60))
   const rim=abs(d-.48), accretion=.5+.5*cos(30*a-170*d+sin(19*a+60*d))
   write(pupil,k,f*(exp(-rim*9)*(.28+.64*accretion)+exp(-rim*48)),exp(-rim*92),sat((.492-d)*91)+glow*.3)
   const solar=abs(d-.42+.026*sin(a*12)+.012*cos(22*a))
   write(sun,k,glow+.6*exp(-solar*16)+glow*j,f*(sat((.41-d)*8)*(.75+.23*j)+.55*exp(-solar*86)))
   const facet=min(1,h*4,(1-h)*1.8),edge=abs(x-.08*y)
   const slab=sat((facet*.67-edge)*35),cut=x>0?.4:.78
   write(crystal,k,slab*(cut+.1*cos(53*x+11*y))+glow*.21,slab*(.4*exp(-edge*17)+.69*exp(-abs(facet*.54-edge)*29)),slab*.82)
   const bow=x+.48*tip,w=.48*tip**.61*(1.19-h*.52)
   const plume=sat((w-abs(bow))*56),rib=abs(bow-.08*tip),grain=sin((y-abs(bow)*.46)*97)
   write(feather,k,plume*(.48+.22*grain+.36*(1-h))+.17*exp(-rib*4)*tip,
         plume*(.85*exp(-rib*45)+.24*exp(-abs(w-abs(bow))*32)+.34*grain**8),plume*.76)
   const leafWidth=tip**.78*(.48+.65*h),vein=sin((u*.66-h*.8)*23)
   const leaf=sat((leafWidth-u)*56),border=exp(-abs(leafWidth-u)*32)
   write(petal,k,leaf*(.32+.58*h+.1*vein+.47*border)+glow*.14,leaf*(.4*border+.26*exp(-u*25)+.19*vein**14),leaf*.84)
   // Blade points down, pommel on top. Sky swords are projections of this mask.
   const sword=max(min(.28-u,h-.01,(h-.01)*1.4-u,.696-h),
      min(.83-u,.041-abs(h-.691+.06*u)),min(.099-u,h-.69,.91-h),.094-u*.49-abs(h-.90))
   const steel=sat(sword*118)
   write(blade,k,steel*(x>0?.53:.91)+.58*exp(-u*4)*tip,steel*(.81*exp(-abs(sword)*36)+.69*exp(-u*15)+.32*exp(-abs(h-.68)*36)),steel*.94)
   const rough=max(abs(x+.32*y),abs(y-.08*x),.76*abs(x+y),.89*abs(x-y))+.029*cos(11*a)+.02*sin(19*a)
   const ash=sat((.57-rough)*96),fault=abs(sin(a*3+4*d+.57*sin(d*15-a*3)))
   const char=.043+(x>-.18*y?.04:.13)+.09*j+.056*sin(x*57+sin(52*y))
   write(rock,k,ash*(char+.87*exp(-fault*15)+.94*exp(-abs(rough-.55)*39))+.14*glow,.41*ash*exp(-fault*42),ash)
   write(ember,k,sat((1-u*1.3-v)*9)+.46*glow,.62*exp(-u*9-v*5))
   const arrow=min(abs(h-.24-.6*u),abs(h-.48-.45*u))
   write(rune,k,sat((.92-u)*8)*exp(-arrow*10),.8*exp(-arrow*31)*sat((.92-u)*8))
   write(disk,k,sat((.979-d)*56)*(.42+.56*d*d),0,sat((.98-d)*43)*.9)
   write(dust,k,glow*(.45+.34*j+.13*sin(18*x+8*y)))
  }
  const map=new T.DataTexture(texels,size,size,T.RGBAFormat)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
 }
 // Two overlapping rank-ten casts, a boss warning and a pulse share this
 // buffer. Only the range written this frame is sent to the renderer.
 const maxQuads=touch?3200:4608, stride=9
 const data=new Float32Array(maxQuads*4*stride),idx=new Uint16Array(maxQuads*6)
 for(let i=0;i<maxQuads;i++){
  const p=i*4;idx.set([p,p+1,p+2,p,p+2,p+3],6*i)
 }
 const buf=new T.InterleavedBuffer(data,stride).setUsage(T.DynamicDrawUsage)
 const geo=new T.BufferGeometry(),map=atlas()
 geo.setIndex(new T.BufferAttribute(idx,1))
 geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0))
 geo.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,3))
 geo.setAttribute('energy',new T.InterleavedBufferAttribute(buf,4,5))
 const mat=new T.ShaderMaterial({
  uniforms:{ink:{value:map}},transparent:true,side:T.DoubleSide,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  toneMapped:false,
  vertexShader:[
   'attribute vec4 energy; varying vec4 power; varying vec2 coord;',
   'void main(){vec4 v=modelViewMatrix*vec4(position,1.0);',
   'power=energy; power.a*=smoothstep(0.85,3.95,-v.z);coord=uv;',
   'gl_Position=projectionMatrix*v;}'
  ].join('\n'),
  fragmentShader:[
   'uniform sampler2D ink; varying vec2 coord; varying vec4 power;',
   'void main(){vec3 tex=texture2D(ink,coord).rgb;',
   'vec3 radiance=power.rgb*tex.r+tex.g*vec3(.95,.96,1.);',
   'float clipGlow=1.0-0.26*smoothstep(0.55,1.0,tex.g);gl_FragColor=vec4(radiance*power.a*clipGlow,tex.b*min(power.a,1.));}'
  ].join('\n')
 })
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat)
 mesh.name='Tempest / invocation';mesh.renderOrder=12
 mesh.frustumCulled=false;mesh.visible=false
 world.add(mesh)
 // Seeded, stateless samples keep fragments on the same path at any frame rate.
 const seeds=new Float32Array(1024)
 for(let i=0,s=8293;i<1024;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;seeds[i]=s/4294967296}
 const rnd=i=>seeds[i&1023]
 let offset=0,limit=data.length,ox=0,oy=0,oz=0,cr=0,cg=0,cb=0,power=0,U=0,V=0
 // Keep the seal at the caster's feet readable while the impact front grows
 // with combat range. Terrain is in world space, including distant districts.
 let span=1,rise=1,weight=1
 const probe=new T.Vector3()
 let rx=1,ry=0,rz=0,ux=0,uy=1,uz=0,fx=0,fy=0,fz=1
 const DU=125/512
 function paint(tile,tint,alpha){
  if(offset>=limit||alpha<.004)return false
  cr=(tint>>16)/255;cg=(tint>>8&255)/255;cb=(tint&255)/255;power=alpha*weight
  U=(tile&3)*.25+1.5/512;V=(tile>>2)*.25+1.5/512
  return true
 }
 function vertex(x,y,z,u,v){
  const X=x*span+ox,Z=z*span+oz,h=y*rise
  let base=oy
  if(terrain&&h<7){
   probe.x=X;probe.z=Z
   base+=(terrain(probe)-oy)*sat((7-h)/6)
  }
  data[offset++]=X;data[offset++]=h+base;data[offset++]=Z
  data[offset++]=U+DU*u;data[offset++]=V+DU*v
  data[offset++]=cr;data[offset++]=cg;data[offset++]=cb;data[offset++]=power
 }
 function quad(x,y,z,ax,ay,az,bx,by,bz){
  vertex(x-ax-bx,y-ay-by,z-az-bz,0,0);vertex(x+ax-bx,y+ay-by,z+az-bz,1,0)
  vertex(x+ax+bx,y+ay+by,z+az+bz,1,1);vertex(x-ax+bx,y-ay+by,z-az+bz,0,1)
 }
 function stamp(tile,x,y,z,w,h,tint,alpha,rot=0){
  if(!paint(tile,tint,alpha))return
  const s=sin(rot),c=cos(rot)
  quad(x,y,z,(rx*c+ux*s)*w,(ry*c+uy*s)*w,(rz*c+uz*s)*w,
       (ux*c-rx*s)*h,(uy*c-ry*s)*h,(uz*c-rz*s)*h)
 }
 function star(x,y,z,r,c,a){
  stamp(sparks,x,y,z,r,r,c,a)
 }
 function ground(tile,x,y,z,w,h,tint,alpha,a=0){
  if(paint(tile,tint,alpha))quad(x,y,z,w*cos(a),0,w*sin(a),-h*sin(a),0,h*cos(a))
 }
 // Camera-facing strip. World-space widths taper to a point for contrails.
 function beam(x,y,z,X,Y,Z,w,tint,alpha,end=w,tile=line){
  if(!paint(tile,tint,alpha))return
  const dx=X-x,dy=Y-y,dz=Z-z
  let a=dy*fz-dz*fy,b=dz*fx-dx*fz,c=dx*fy-dy*fx
  const f=1/sqrt(a*a+b*b+c*c+1e-8)
  a*=f;b*=f;c*=f
  vertex(x-a*w,y-b*w,z-c*w,0,0);vertex(x+a*w,y+b*w,z+c*w,1,0)
  vertex(X+a*end,Y+b*end,Z+c*end,1,1);vertex(X-a*end,Y-b*end,Z-c*end,0,1)
 }
 function circle(r,y,w,tint,alpha,rot=0,tile=line,n=touch?42:64,px=0,pz=0){
  if(r<=0||alpha<.004)return
  const l=max(0,r-w),h=r+w
  let s=sin(rot),c=cos(rot)
  for(let i=1;i<=n;i++){
   if(!paint(tile,tint,alpha))break
   const a=rot+i*tau/n,S=sin(a),C=cos(a)
   const u=tile===line
   vertex(px+s*l,y,pz+c*l,0,0);vertex(px+s*h,y,pz+c*h,u?1:0,u?0:1)
   vertex(px+S*h,y,pz+C*h,1,1);vertex(px+S*l,y,pz+C*l,u?0:1,u?1:0)
   s=S;c=C
  }
 }
 // Helix, arc or tilted orbit, with a luminous spine and tapered tips.
 function arc(a,len,r,R,y,Y,tilt,width,tint,alpha,n=touch?21:33){
  let x=sin(a)*r,z=cos(a)*r,h=y+tilt*sin(a),w=0
  for(let i=1;i<=n;i++){
   const t=i/n,b=a+t*len,l=r+t*(R-r),X=sin(b)*l,Z=cos(b)*l,H=y+t*(Y-y)+tilt*sin(b)
   const W=width*sin(t*PI)**.65
   beam(x,h,z,X,H,Z,w,tint,alpha,W)
   x=X;z=Z;h=H;w=W
  }
 }

 // Forked discharges. Knots change only at a strike's retrigger.
 function fork(x,y,z,X,Y,Z,w,c,a,seed,scatter=.9,n=13){
  let p=x,q=y,r=z
  for(let i=1;i<=n;i++){
   const t=i/n,k=seed+i*7,j=i===n?0:scatter
   const P=x+(X-x)*t+(rnd(k)-.5)*j,Q=y+(Y-y)*t+(rnd(k+1)-.5)*.43*j,R=z+(Z-z)*t+(rnd(k+2)-.5)*j
   const width=w*(.6+.46*rnd(k+3))
   beam(p,q,r,P,Q,R,width,c,a)
   if(i%5===3){
    const dx=(rnd(k+4)-.5)*j*2.3,dz=(rnd(k+5)-.5)*j*2.3
    beam(P,Q,R,P+dx,Q+.4,R+dz,width*.42,c,a,.08)
    beam(P+dx,Q+.4,R+dz,P+dx*1.44,Q+1.16,R+dz*1.26,.1,c,a*.86,.002)
   }
   p=P;q=Q;r=R
  }
 }
 // Shared keyframes: invocation, 450 ms contact and two travelling shock fronts.
 function invoke(t,c,l,s,attackRadius){
  const u=sat((t+.45)/.45),inward=1-u,opacity=env(t+.45,1.82,.14,.78),radius=1+ease(u)*3.15
  if(opacity>0){
   circle(radius,.065,.49,c,.84*opacity,u*.66+t*.33,glyph,36)
   circle(radius-.56,.07,.15,l,.82*opacity)
   circle(radius*.62,.08,.28,s,.77*opacity,-u*.57-t*.42,rune,20)
   for(let i=0;i<8;i++){
    const angle=i*tau/8+u*.66+t*.33,k=sin(angle),j=cos(angle)
    ground(ember,4.85*k,.078,4.85*j,.21,.72,l,opacity,-angle)
    if(i%2===0)arc(u*3.4+angle,3.2,3.55,1.13,.09,1.98+max(t,0)*3.5,.18,.13,c,opacity*.86,15)
   }
  }
  if(t<0){
   const enter=ease(u),w=enter*(1-.62*u)
   star(0,1.64,0,1.86*w,c,enter)
   stamp(streak,0,1.78,0,.12,5*w,l,enter*.67,PI/2)
   for(let i=0;i<(touch?49:86);i++){
    const angle=i*2.4+t*.7,b=rnd(i+79),r=1+(2+b*12)*inward,y=rnd(i)*3.8
    beam(sin(angle)*r,y,cos(angle)*r,sin(angle)*(r-1.3),y*.8+.27,cos(angle)*(r-1.3),.008,i%3?s:l,enter,.075,streak)
   }
  }else{
   const blast=exp(-5*t)
   star(0,1.2,0,9,c,.89*blast)
   stamp(streak,0,1.39,0,.56,11,l,.95*blast,PI/2)
   for(let i=0;i<2;i++){
    const age=t-i*.175
    if(age>=0&&age<1.34){
     const r=1.13+((i?.82:1)*attackRadius-1.13)*ease(age/1.34),light=1-age/1.34
     circle(r,.2,.75,i?l:c,.96*light)
     circle(r-.98,.204,i?.36:.5,i?s:l,.8*light,-t*.55,i?rune:line,48)
    }
   }
  }
 }
 function fragments(t,c,l,tile=ember,pull=false){
  const count=touch?109:214
  for(let i=0;i<count;i++){
   const j=i*4,u=(t-rnd(j+2)*.37)/(1.23+rnd(j)*1.26)
   if(u<0||u>=1)continue
   const life=env(u,1,.05,.28),d=pull?1-u:u,a=i*2.4+d*(pull?3.7:.34)
   const r=(2.8+rnd(j+1)*18)*(.12+ease(d)*.88),x=sin(a)*r,z=cos(a)*r
   const y=.29+(1.29+rnd(j+3)*9.43)*d*(1-d)*2.7
   const tint=i%3?c:l,w=.048+rnd(j+3)*.096
   if(i%6===0){star(x,y,z,w*5,l,life);continue}
   if(i%3===0)beam(x,y,z,.9*x,.89*y,.9*z,w,tint,life,.02,streak)
   else stamp(tile,x,y,z,w,w*(1+rnd(j)*1.3),tint,life,i+6*d)
  }
 }
 function lightning(t,c,l,s){
  const alpha=env(t+.19,2.58,.17,.68)
  if(!alpha)return
  const n=touch?10:16
  for(let i=0;i<n;i++){
   const w=i*tau/n+.09,r=7.53+2.69*(i%2),x=sin(w)*r,z=cos(w)*r
   const delay=(i%4)*.06,p=max(0,t-delay),seed=53*i+floor(p*13)*121
   const power=alpha*(.54+.42*(.5+.5*cos(p*27+i*2)))
   const a=w+tau/n,R=7.53+2.69*(1-i%2)
   if(t>delay){
    fork(x,.87,z,sin(a)*R,1.5,cos(a)*R,.18,i%3?s:l,power*.87,seed,.74,8)
    fork(x,.24,z,1.62*x,18,1.62*z,.39,c,power,seed+31,1.89,19)
    beam(x,.24,z,1.45*x,15,1.45*z,1.29,c,.33*power,1.8)
    star(x,.39,z,2.5,l,power)
   }else{
    fork(x*.47,12,z*.47,.83*x,.38,.83*z,.13,s,power,seed,1.3)
   }
   if(i%2===0)fork(x,.44,z,x*2.05,.32,z*2.05,.195,l,power,seed+3,1.46,10)
  }
  if(t>0){
   const a=env(t,1.66,.04,.73)
   for(let i=0;i<5;i++){
    const ang=i*tau/5
    fork(.82*sin(ang),1.6,.82*cos(ang),11*sin(ang),.42,11*cos(ang),.24,c,a*.92,i*13+floor(t*17)*9,1.72)
    arc(ang+t*6,4.25,2,6,.68,5,1.3,.29,s,a)
   }
  }
 }
 function solar(t,c,l,s){
  const q=sat((t+.45)/.45),light=env(t+.45,2.95,.28,.97)
  const flare=exp(-4*max(0,t)),y=t<0?8.3-q*q*6.21:2.1+max(t,0)*.45
  const r=t<0?1.2+q*2.3:3.5*flare
  if(r>.06){
   stamp(sun,0,y,0,r,r,c,light,t*2)
   for(let i=0;i<17;i++){
    const a=i*tau/17+t*1.4
    stamp(flame,rx*r*.57*sin(a),y+r*.63*cos(a),rz*r*.57*sin(a),r*.22,r*.58,i%2?c:l,light*.64,-a)
   }
  }
  if(t<=0)return
  for(let i=0;i<3;i++){
   const age=t-.24*i,a=env(age,1.93,.17,.75)
   if(!a)continue
   const radius=2.2+ease(age/1.93)*(11.5+3*i)
   arc(t*3+i*2.1,5.3,radius-.7,radius,1.6,.35,.76,.91,i===0?s:c,a)
   const n=touch?14:22
   for(let j=0;j<n;j++){
    const k=j*tau/n+i*1.5+t*.64,x=radius*sin(k),z=radius*cos(k)
    const h=(1.15+1.86*rnd(i*71+j))*(.91+.13*sin(12*t+j))
    stamp(flame,x,h*.8,z,h*.67,h,i%2?c:s,a*.95,.16*cos(k))
    star(x,.48,z,h*1.23,c,.74*a)
    if(j%3===0)beam(x,.3,z,x*1.32,h*1.52,z*1.32,.47,l,.83*a,.05)
   }
  }
 }
 function glacier(t,c,l,s){
  // Six branches of a giant snowflake, from centre to the outer crown.
  for(let i=0;i<12;i++){
   const a=(i+.5)*tau/12,q=sin(a),b=cos(a)
   for(let j=0;j<4;j++){
    const r=3.3+j*4.96+(i%2)*1.6,age=t+.17-.155*j-.096*(i%2)
    const alpha=env(age,2.05,.095,.52)
    if(!alpha)continue
    const grow=ease(age/.47),peak=(1.02+j*.8)*(i%2?.79:1.3)
    const h=peak*grow*(.86+.26*rnd(i+12*j))*(1-sat((age-1.48)*1.64))
    const x=q*r,z=b*r
    beam(x,.19,z,q*(r-4),.19,b*(r-4),.5,c,alpha,.11)
    if(j%2===1){
     for(const sign of [-1,1])beam(x,.19,z,q*(r-2.55)+sign*b*3.2,.19,b*(r-2.55)-q*sign*3.2,.27,l,alpha,.08)
    }
    if(h<.02)continue
    for(let k=-1;k<=1;k++){
     const W=k===0?h:h*.56
     stamp(crystal,x+k*b*.74,W*.85,z-k*q*.74,.48*W,W,k===0?c:s,.99*alpha,.26*k+.21*q)
    }
    star(x,h*1.65,z,.91,l,alpha)
    ground(dust,x,.19,z,3.2,3.2,c,.74*alpha)
   }
  }
 }
 function horizon(t,c,l,s){
  const h=2.85+1.66*sat((fy-.28)*2.1)+.25*sin(4*t),alpha=env(t+.42,2.71,.32,.62)
  const scale=ease((t+.45)/.72)*(1-sat((t-1.66)/.45))
  for(let i=0;i<8;i++){
   const r=4.35+i*2.35
   arc(i*.8-t*3.54,5.7,r*1.23,1.44,.44+i*.08,h,.56+i*.096,.52,i%2?s:c,.79*alpha)
   arc(i*.5-t*5.3,4.6,r,2.33,.97,h,.95,.14,i%3?c:l,.81*alpha)
  }
  if(scale>0){
   const r=3.36*scale
   stamp(pupil,0,h,0,r,r,c,1.09*alpha,t*2)
   stamp(streak,0,h,0,.36,7*scale,l,.56*alpha,PI/2+.21)
   arc(-t*5,4.71,r*.61,r*.78,h,h,.33,.43,l,.86*alpha)
  }
  if(t>1.78){
   const u=(t-1.78)/.81,a=env(u,1,.2,.56)
   star(0,h,0,5,l,a)
   circle(19*ease(u),.19,.9,c,a)
  }
 }
 function cyclone(t,c,l,s){
  const e=env(t+.44,2.98,.35,.55),k=ease((t+.45)/.98)
  for(let i=0;i<9;i++){
   let a=i*tau/9-t*4.45
   arc(a,8.3,1.39+2*k,4+10*k,.26,7.9,-.78,.53,i%2?c:s,e*.69)
   arc(a+.55,7.85,2+2*k,5+9*k,.37,7.84,-.97,.14,i%2?l:c,e*.96)
  }
  for(let i=0;i<(touch?86:169);i++){
   const u=(rnd(i)+max(0,t)*.53)%1,r=(1.47+u*10+rnd(i*3)*6)*k
   const a=i*2.4-t*4.45+u*2,x=sin(a)*r,y=.23+u*8.24,z=cos(a)*r
   const w=.061+.17*rnd(i+5)
   stamp(feather,x,y,z,w,w*1.65,i%3?l:c,e*env(u,1,.15,.29),i+t*6)
   if(i%6===0)beam(x,y,z,sin(a+.28)*r,y-.47,cos(a+.28)*r,.091,c,e,.001)
  }
  if(t>0)for(let i=0;i<4;i++){
   const p=t-.44*i
   if(p>0&&p<1.06)circle(2+17*ease(p),.28,.49,l,env(p,1.06,.15,.78))
  }
 }

 function skyfall(t,c,l,s){
  const count=touch?15:24
  for(let i=0;i<count;i++){
   const a=(i+.55)*2.4,r=i?5+rnd(2*i)*13:2.46,p=t-1.76*(i/count)
   if(p<-.53||p>1.02)continue
   const x=sin(a)*r,z=cos(a)*r,w=i===0?2.22:.8+rnd(i+177)*.88
   if(p<0){
    const h=.77-p*34,X=x-h*.44,Z=z-h*.13,alpha=env(p+.54,.6,.23,.066)
    circle(w*1.22,.19,.28,s,alpha,0,line,20,x,z)
    beam(X,h,Z,X-5.17,h+12,Z-1.55,w*.93,c,.91*alpha,.08)
    beam(X,h,Z,X-4.21,h+9,Z-1.16,w*.52,l,alpha,.23)
    stamp(sun,X,h,Z,w*1.64,w*1.64,c,alpha,p*5)
    stamp(rock,X,h,Z,w,w,c,alpha,p*6)
   }else{
    const radius=4.32*ease(p),A=env(p,1.02,.048,.7)
    circle(radius,.188,.37,c,A,0,line,22,x,z)
    star(x,.37,z,4.52,l,A)
    stamp(flame,x,1.95,z,2.81,2.84,c,A)
    for(let j=0;j<6;j++){
     const q=j*tau/6,y=.25+sin(p*PI)*(1.54+rnd(i+j)*3.55)
     const X=x+sin(q)*radius,Z=z+cos(q)*radius
     stamp(rock,X,y,Z,.49,.52,c,A,j+5.46*p)
     beam(X,y,Z,(X+x)*.5,y*.5,(Z+z)*.5,.15,l,A,.0)
    }
   }
  }
 }
 function seraph(t,c,l,s){
  const k=ease((t+.39)/.92),A=env(t+.36,2.75,.31,.74),f=.37*sin(t*5)
  // Wings open away from the player's shoulders, camera-aligned in azimuth.
  const length=hypot(rx,rz)||1,X=rx/length,Z=rz/length
  for(let j=0;j<2;j++){
   for(let side=-1;side<=1;side+=2){
    for(let i=0;i<13;i++){
     const d=i/12,reach=(.96+d*(j?2.24:4.14))*side*k,bend=.97+1.64*d
     const y=1.02+.63*j+d*d*(2.46+f)*k+1.1*sin(d*PI)
     const h=(j?.52:.82)*(.74+k)*(.72+d*.8)*(.76-.13*cos(d*PI))
     stamp(feather,X*reach+Z*bend,y,Z*reach-X*bend,.73*side,h,j?l:c,A*.94,-side*(.63+d*.85-f*.28))
     if(!j&&i%3===1)star(X*reach+Z*bend,y,Z*reach-X*bend,.38,l,A)
    }
   }
  }
  circle(1.47*k,2.65+.13*sin(5*t),.24,l,A,t*.44,glyph,20)
  for(let i=0;i<16;i++){
   const a=t*.46+i*tau/16,r=4.21+10*k,x=r*sin(a),z=r*cos(a)
   const d=env(t-.22*(i%3),2.07,.4,.85)
   beam(x,.19,z,x,18,z,.3+(i%3)*.33,i%3?c:s,d,.12)
   star(x,.19,z,2.85,l,d)
   if(i%2===0)arc(a,2.9,2,9.14,.38,4.41,.66,.16,i%4?c:s,d)
  }
  for(let i=0;i<(touch?36:88);i++){
   const u=(rnd(i)*.96+.42*(t+.45))%1,r=2+rnd(i+93)*12,a=i*2.4+t*.27
   stamp(feather,r*sin(a),9.61*(1-u),r*cos(a),.18,.32,i%2?c:l,A*env(u,1,.11,.27),sin(t*4+i)*1.23+i)
  }
 }
 function lotus(t,c,l,s){
  for(let layer=0;layer<3;layer++){
   const n=8+4*layer,p=t+.25-layer*.19,k=ease(p/.83),A=env(p,2.36,.19,.76)
   if(!A)continue
   for(let i=0;i<n;i++){
    const a=i*tau/n+.24*layer+t*(layer===1?.32:-.36),X=sin(a),Z=cos(a)
    const length=k*(1+layer*.63)*(2.89+.37*sin(t*5+layer)),foot=1.13+1.75*layer
    const lean=k*(.46+.29*layer),r=foot+length*lean,h=length*sqrt(1-lean*lean*.78)
    const halfWidth=length*.61
    // Real planes with radial hinges, allowing the flower to open in 3D.
    const near=sat((X*fx+Z*fz)*1.97)
    if(paint(petal,layer%2?s:c,(.86-.63*near)*A))
     quad(X*r,.24+h,Z*r,Z*halfWidth,0,-X*halfWidth,X*length*lean,h,Z*length*lean)
    const x=X*(r+length*lean),z=Z*(r+length*lean)
    star(x,.24+2*h,z,1.15,l,A*.84)
    beam(X*foot,.26,Z*foot,x,.24+2*h,z,.23,l,(.83-.5*near)*A,.0)
   }
  }
  for(let i=0;i<7;i++){
   const a=i*tau/7+t*2.4
   arc(a,3.94,16,1.18,.26,1.56,.44,.29,i%2?c:l,env(t,2.49,.55,.48))
  }
 }
 function blades(t,c,l,s){
  // A suspended constellation tips inward at contact, before the swords fall.
  const halo=env(t+.44,.99,.22,.44)
  if(halo>0)for(let i=0;i<10;i++){
   const a=i*tau/10+t*1.79,r=4.95-2.14*ease((t+.44)/.96)
   const x=r*sin(a),z=r*cos(a),h=2.68+.31*cos(a*2)+2.71*max(0,t)
   stamp(blade,x,h,z,.46,1.29,c,halo,.78*sin(a))
   star(x,h,z,.97,s,halo*.7)
  }
  const n=touch?16:26
  for(let i=0;i<n;i++){
   const a=i*2.4,r=4.62+1.53*(i%3)+6.8*rnd(i),x=sin(a)*r,z=cos(a)*r
   const p=t-1.47*(i/n),h=1.73+1.31*rnd(i+257)
   const w=h*.42,y=h*.87+(p<0?max(0,-p*31):0),d=env(p+.51,1.67,.23,.58)
   if(!d)continue
   stamp(blade,x,y,z,w,h,i%4?c:s,d,-.17*sin(a))
   stamp(streak,x,y,z,w*1.84,h*1.88,c,d*.64,-.17*sin(a))
   if(p<.18)beam(x,y+h*.7,z,x,18,z,w*.71,c,d*.86,.11)
   if(p>0){
    const r=ease(p/.72)*2.28
    circle(r,.19,.31,c,d*.77,0,line,18,x,z)
    star(x,.31,z,2.61,l,d)
   }
  }
  for(let i=0;i<8;i++){
   const p=t-i*.19,d=env(p,.62,.04,.48)
   if(!d)continue
   const a=i*2.1+t*.79,x=sin(a),z=cos(a),r=1+18*ease(p/.6)
   beam(-x*r,5.31,-z*r,x*r,.16,z*r,.91,c,d,.11,streak)
   beam(-x*r,.16,-z*r,x*r,5.31,z*r,.84,l,d,.11,streak)
   arc(a+t*4.13,5.91,1,r,2.8,.22,1.68,.28,s,d)
  }
 }
 function rupture(t,c,l,s,radius=21){
  const n=touch?10:16
  for(let i=0;i<n;i++){
   const a=i*tau/n+.08,q=sin(a),b=cos(a),A=env(t,2.52,.11,.81)
   if(t<0){
    const w=env(t+.4,.44,.21,.07)
    beam(q,.24,b,q*4,.19,b*4,.29,c,w,.01)
    continue
   }
   let x=q,y=b
   for(let j=1;j<=13;j++){
    const id=i*37+j,p=t-j*.036,r=radius*j/13,no=(rnd(id)-.5)*min(1.69,r*.28)
    if(p<0)break
    const X=q*r+b*no,Y=b*r-q*no
    beam(x,.19,y,X,.19,Y,.59,s,A*.81,.36)
    beam(x,.22,y,X,.22,Y,.18,l,.76*A,.09)
    if(j%3===2){
     beam(X,.21,Y,X+b*2,.21,Y-q*2,.22,c,A,.01)
     const age=p/(.74+rnd(id)*.74),h=.81+3.49*rnd(id+1),lift=sin(PI*sat(age))*h
     const h1=.49+1.21*rnd(id+5)
     stamp(rock,X+q*age,.37+lift,Y+b*age,h1,h1*(.84+.67*rnd(id+9)),c,env(age,1,.12,.21),no+age*4.86)
     stamp(sparks,X,.19,Y,2.05,1.63,c,.77*A)
     stamp(dust,X,.34+age,Y,1.7+age,.88+age,c,.51*env(age,1,.12,.55))
     beam(X,.29,Y,X,h*1.7,Y,.91,l,.94*env(age,.69,.074,.5),.045)
    }
    x=X;y=Y
   }
  }
 }
 const magic=[lightning,solar,glacier,horizon,cyclone,skyfall,seraph,lotus,blades,rupture]
 const baseRadii=[22,20,23,24,21,25,20,21,22,24]
 const motes=[ember,ember,crystal,ember,feather,ember,feather,petal,crystal,rock]
 const emblems=[sparks,sun,crystal,pupil,feather,rock,feather,petal,blade,rock]
 // Rank is an integer from 1 to 10. New layers share the simulation clock
 // with the original spell. Each has an attack and a release envelope.
 // The rotating jewels can be counted while the player channels.
 function constellation(t,id,rank,c,l,s){
  const age=t+.45,base=env(age,1.82,.32,.62),u=ease(age/.62)
  if(base){
   const phi=age*1.52,r=1.6+u*3.44
   for(let j=0;j<rank;j++){
    const a=phi+j*tau/rank,q=sin(a),b=cos(a),h=.27+sin(age*PI/1.82)**2*(1.12+.54*sin(a*3+age))
    beam(r*q,.2,r*b,r*q,h,r*b,.1,c,base*.84,.015)
    stamp(emblems[id],r*q,h,r*b,.19,.42,j%2?s:c,base,-a)
    star(r*q,h,r*b,.58,l,base*.8)
   }
   if(rank>=3){
    const n=rank+2
    for(let j=0;j<n;j++){
     const a=j*tau/n-phi*.53,radius=5.8+1.42*u
     ground(rune,sin(a)*radius,.22,cos(a)*radius,.58,.88,l,base*.73,-a)
     if(rank>=6)ground(ember,sin(a)*8.65,.2,cos(a)*8.65,.21,.72,c,base*.87,-a)
    }
   }
   if(rank>=5){
    circle(5.4*u,.22,.14,s,base*.82,-phi*.65,line,40)
    if(rank>=9)circle(9.8*u,.21,.58,c,.62*base,-phi*.54,glyph,40)
   }
  }
 }

 // Satellites are built on the wavefront, from the ground up, in metres.
 // Keep the near side thin and leave sight of MYC and incoming telegraphs.
 function domain(t,id,rank,c,l,s){
  const evolve=(rank-1)/9,phase=rank===10?1.95:1.76
  const crown=env(t+.19,2.23+evolve*.42,.32,.63)
  const release=rank>=7?env(t-phase,1.08+(rank-7)*.12,.26,.77):0
  if(!crown&&!release)return
  const count=3+floor(rank*.5),size=.48+.52*evolve,burst=ease((t-phase)/1.31)
  const xp=id===3||id===7
  for(let i=0;i<count;i++){
   // The detached ring revolves about the casting point, never the camera.
   const a=i*tau/count+.23,angle=a+(id===4?-1.36:id===3?1.4:id===1?.29:.0)*t
   const q=sin(angle),b=cos(angle),near=sat(q*fx+b*fz)
   const lag=.054*(i%3),age=t+.13-lag,k=ease(age/.64)
   const A=crown*sat(age/.33)*(.98-.68*near)
   const r=6+(.39+evolve*.61)*k*(6+1.3*cos(i*3.63))
   const x=q*r,z=b*r,h=k*size*(5.46+sin(i*4.5+t*2.2))
   if(A>.01){
    // Lightning rods link overhead, gathering luminous knots at the tips.
    if(id===0){
     const j=floor(max(0,t)*9),H=h+1.48
     fork(x,.12,z,x*1.15,H,z*1.15,.19,c,A,37*i+j*17,1.26,7)
     star(x*1.15,H,z*1.15,1.63,l,A)
     if(rank>=4){
      const B=a+tau/count,R=(6+(.39+evolve*.61)*k*(6+1.3*cos((i+1)%count*3.63)))*1.15
      fork(x*1.15,H,z*1.15,sin(B)*R,H+.7,cos(B)*R,.12,s,A*.87,j*23+61*i,.95,7)
     }
     if(rank>=8){
      const f=(.96+.26*cos(age*8+i)),d=H*f
      stamp(ember,x*1.15,H,z*1.15,.28,d*.24,l,A)
      beam(x*1.15,H,z*1.15,q*1.6,16,b*1.6,.28,c,.69*A,.01)
     }
    }
    // Magnetic loops curl around the stellar edge, then shed fire.
    if(id===1){
     const w=(2.4+size)*k,n=touch?10:16,drift=sin(t*4+i)*.6
     let X=x-b*w,Z=z+q*w,H=.24
     for(let j=1;j<=n;j++){
      const v=PI*j/n,f=sin(v),o=-cos(v)*w,P=x+b*o+q*drift*f,Q=.24+1.48*h*f,R=z-q*o+b*drift*f
      beam(X,H,Z,P,Q,R,.17+.33*f,c,A*.94)
      if(j%3===2&&rank>=4)stamp(flame,P,Q,R,.86,1.91,j%2?l:s,.74*A,v-1.5)
      X=P;Z=R;H=Q
     }
     if(rank>=8){
      const radius=.88+sin(t*4+i)*.21
      stamp(sun,x,h*.94,z,radius*1.75,radius*1.75,c,A,a+t*2.1)
      stamp(streak,x,h*.94,z,.16,3.51,l,A,1.38)
     }
    }
    // Ice towers launch snowflakes whose six spokes branch at their ends.
    if(id===2){
     const H=h*1.45,Y=1+H
     stamp(crystal,x,H*.5,z,.94*size,H*.6,s,A*.81,.27*q)
     for(let j=0;j<6;j++){
      const v=t*.58+j*PI/3,X=sin(v),Yd=cos(v),w=1.51*size
      const P=x+rx*X*w,Q=Y+Yd*w,R=z+rz*X*w
      beam(x,Y,z,P,Q,R,.12,c,A,.06)
      if(rank>=4)stamp(crystal,P,Q,R,.28,.64,l,A,-v)
      if(rank>=8)beam(P,Q,R,P+rx*Yd*.57,Q-X*.57,R+rz*Yd*.57,.063,c,A,.014)
     }
     star(x,Y,z,1.25,l,A)
    }
    // Secondary singularities spiral inward to feed the main event horizon.
    if(id===3){
     const D=1-.77*ease(max(0,t-1.07)/1.28),X=x*D,Z=z*D,H=h*.58+.69
     const w=size*(1.73+.28*sin(a+t*3))
     stamp(pupil,X,H,Z,w,w,i%2?c:s,A,a-t*3)
     stamp(streak,X,H,Z,.12,2.5*w,l,A*.77,1.12+.21*q)
     if(rank>=4){
      let P=X,Q=H,R=Z
      for(let j=1;j<=10;j++){
       const u=j/10,v=angle-u*1.9,d=D*r*(1-.76*u),xx=sin(v)*d,yy=H+.86*sin(v*3),zz=cos(v)*d
       beam(P,Q,R,xx,yy,zz,.18*(1-u),s,.73*A)
       if(j%4===1&&rank>=8)stamp(rock,xx,yy,zz,.26,.31,c,A,j+t*3)
       P=xx;Q=yy;R=zz
      }
     }
    }
    // Orbiting tornadoes twist against the main column.
    if(id===4){
     const n=touch?15:24,H=h*1.46,w=1.8*size
     let P=x,Q=.31,R=z
     for(let j=1;j<=n;j++){
      const u=j/n,d=w*(.14+u*u),v=u*13.6+t*7+a
      const X=x+sin(v)*d+u*b,Y=.31+u*H,Z=z+cos(v)*d-u*q
      beam(P,Q,R,X,Y,Z,.13+.19*u,i%2?c:s,A*.87)
      if(rank>=4&&j%4===0)stamp(feather,X,Y,Z,.34,.85,l,A,v)
      P=X;Q=Y;R=Z
     }
     if(rank>=8)beam(x,.2,z,x+b,H,z-q,.94,c,A*.33,2.5)
    }
    // Each parent meteor splits on approach into a shower of burning shards.
    if(id===5){
     const u=sat((t+.09-.14*i)/1.04),T=1-u*u,H=.32+T*17.4,X=x-7.24*T,Z=z-3.9*T
     const glow=A*env(t+.09-.14*i,1.45,.14,.37)*(1-.51*near)
     const w=size*(2+sin(PI*u)*.43)
     beam(X,H,Z,X-4,H+11,Z-2.7,w,c,glow*.84,.04)
     stamp(rock,X,H,Z,w,w,c,glow,i+u*5.2)
     if(rank>=4)for(let j=0;j<(rank>=8?7:3);j++){
      const v=2.4*j,U=u*u*3.14,xx=X+sin(v)*U,yy=H+1+4*rnd(29*i+j),zz=Z+cos(v)*U
      stamp(rock,xx,yy,zz,w*.32,w*.32,s,glow,v+u*6)
      beam(xx,yy,zz,xx-2,yy+5,zz-1,.22,l,glow,.04)
     }
     if(u===1)stamp(flame,x,1.82,z,2.89,4.8,s,glow)
    }
    // A choir of spinning golden wheels with a cross of light in each iris.
    if(id===6){
     const H=h*.96+1,radius=1.56*size
     let P=x+b*radius,Q=H,R=z-q*radius
     for(let j=1;j<=16;j++){
      const v=tau*j/16,d=cos(v)*radius,X=x+b*d,Y=H+sin(v)*radius,Z=z-q*d
      beam(P,Q,R,X,Y,Z,.16,j%4?c:l,A)
      if(rank>=4&&j%2===0)stamp(feather,X,Y,Z,.32,.71,j%4?l:s,A,v+.29*t)
      P=X;Q=Y;R=Z
     }
     stamp(streak,x,H,z,.23,2.9,l,A)
     stamp(streak,x,H,z,.16,1.74,c,A,PI/2)
     if(rank>=8)beam(x,.21,z,x,H,z,.071,s,.92*A,.4)
    }
    // Small lotuses bloom in the wake of the first flower, then fold shut.
    if(id===7){
     const d=ease((t+.04-i*.06)/.81)*(1-.78*ease((t-1.16)/1.2))
     const H=max(.01,h*.61*d)
     for(let j=0;j<(rank>=8?12:6);j++){
      const a=j*2.4+.57*t,Q=sin(a),B=cos(a),r=H*(j%2?.82:1.13),w=H*.51,y=H*(j%2?.86:.44)
      if(paint(petal,j%2?s:c,.76*A*d))quad(x+Q*r,.26+y,z+B*r,B*w,0,-Q*w,Q*r,y,B*r)
      if(rank>=4&&j%2===0)star(x+Q*r*2,.24+y*2,z+B*r*2,.79,l,A*d)
     }
     stamp(streak,x,.36+H,z,.32,H*2.8,l,A*.76)
    }
    // Paired sabres fan out from a greatsword. Crossguards trace the stars.
    if(id===8){
     const w=size*(3.83+sin(i+t*2)*.63),H=.16+w+14*(1-k)
     stamp(blade,x,H,z,w*.42,w,c,.96*A)
     stamp(streak,x,H,z,w*.38,w*1.35,s,A*.75)
     if(rank>=4)for(let side=-1;side<=1;side+=2){
      const d=w*side*.37
      stamp(blade,x+rx*d,H*.72,z+rz*d,w*.23,w*.72,i%2?s:l,.82*A,-side*.48)
     }
     if(rank>=8){
      const v=angle+tau/count
      beam(x,H+w*.42,z,r*sin(v),H,r*cos(v),.11,l,A*.77)
      star(x,H+w*.42,z,1.62,l,A)
     }
    }
    // Magma thrusts a fault of black stone into the air, block by block.
    if(id===9){
     const lift=h*1.28*sat((2.25-t)*1.3),lean=.25*lift
     for(let j=0;j<6;j++){
      const u=j/5,w=(1.72-u*.71)*size,X=x+q*u*lean,Y=.31+lift*u,Z=z+b*u*lean
      stamp(rock,X,Y,Z,w,w*1.47,c,.89*A,j+i*.3)
      if(rank>=4)stamp(flame,X+b*w*.57,Y,Z-q*w*.57,.79,w*1.36,s,.76*A,q*.34)
     }
     if(rank>=8){
      beam(x,.22,z,x+q*lean,lift+4,z+b*lean,.54,l,A*.89,.014)
      star(x+q*lean,lift,z+b*lean,1.73,c,A)
     }
    }
   }
   if(release>0){
    const d=(xp?1-burst:burst),radius=2.1+d*16,H=1.42+sin(PI*d)*(3+i%3)
    const w=size*(rank===10?.94:.75),a=angle+t*.76,X=sin(a)*radius,Z=cos(a)*radius
    const fade=release*(1-.91*sat(sin(a)*fx+cos(a)*fz))
    stamp(emblems[id],X,H,Z,w,w*1.46,c,fade,id===8?0:a)
    beam(X,H,Z,.77*X,H*.54,.77*Z,.29,l,fade*.76,.02)
   }
  }
  if(rank===10&&release){
   const retreat=xp?1-burst:burst
   circle(3.9+retreat*17,.22,.94,c,release*.9)
   circle(2.25+retreat*17,.22,.59,l,release*.75,(t-phase)*.91,glyph,40)
  }
 }
 // At rank ten a second damage pulse arrives 880 ms after first contact.
 // Stage its silhouette on the far side of the avatar. Neither the warning
 // geometry nor the hit radius follows this camera-facing artwork.
 function echo(t,id,c,l,s){
  const a=t-.88,A=env(a+.22,2.72,.54,.72)
  if(!A)return
  const q=1/(hypot(rx,rz)||1),X=rx*q,Z=rz*q
  const far=10+1.6*ease(a/.87),x=Z*far,z=-X*far
  const k=ease((a+.22)/.93),y=2.87+k*1.32+.33*sin(a*4)
  const scale=1-.86*sat((a-1.92)/.61),W=A*scale
  if(id===0){
   // An electric cage arcs between the tines of a lightning trident.
   for(let i=-2;i<=2;i++){
    const d=i*3.21,h=2.1+(7.48-abs(i)*2.42)*k,P=x+X*d,Q=z+Z*d
    const seed=17*floor(8*t)+39*i
    fork(P,.18,Q,P+X*i,h,Q+Z*i,.37,c,A,seed,1.8,10)
    star(P+X*i,h,Q+Z*i,1.72,l,A)
    if(i)fork(P+X*i,h,Q+Z*i,x,y+1.3,z,.16,s,.8*A,seed+181,.77,7)
    beam(P,.26,Q,P+X*i,h,Q+Z*i,.7,c,.44*A,.25)
   }
  }else if(id===1){
   // The remnant star goes dark and sheds its corona.
   const w=4.86*k*scale
   stamp(sun,x,y,z,w,w,c,.91*A,-t)
   stamp(pupil,x,y,z,w*.78,w*.78,s,A,t)
   for(let i=0;i<18;i++){
    const phi=i*tau/18+t*.79,R=w*(.57+.064*sin(4*t+i*2.4))
    const P=x+X*R*sin(phi),Q=z+Z*R*sin(phi)
    stamp(flame,P,y+R*cos(phi),Q,w*.22,w*(.29+.31*rnd(i+71)),i%3?c:l,A,-phi)
   }
   stamp(streak,x,y,z,.29,w*2.41,l,W,PI/2-.21)
  }else if(id===2){
   // Interleaved spearheads grow into a diadem.
   for(let i=-7;i<=7;i++){
    const phi=i*.161,w=(i%2?1.3:2.17)+1.64*(1-abs(i)/7)
    const P=x+X*sin(phi)*7,Q=z+Z*sin(phi)*7,H=.47+w*k
    stamp(crystal,P,H,Q,.48*w*k,w*k,i%2?s:c,A,-phi*.65)
    star(P+X*sin(phi*.65)*H,H*(1+cos(phi*.65)),Q+Z*sin(phi*.65)*H,.84,l,W)
    if(i%2===0)beam(P,.4,Q,P+X*sin(phi)*3.1,H*2.4,Q+Z*sin(phi)*3.1,.17,l,W,.01)
   }
  }else if(id===3){
   // Two singularities tighten into one. The light trail is the orbit itself.
   for(let i=0;i<2;i++){
    const spin=t*3.78+PI*i,d=(1-ease((a-.81)/1.49))*4.58
    let P=x+X*d*cos(spin),Q=z+Z*d*cos(spin),H=y+.54*d*sin(spin)
    for(let j=1;j<=22;j++){
     const v=spin-.17*j,f=d+.14*j,xx=x+X*f*cos(v),zz=z+Z*f*cos(v),yy=y+.54*f*sin(v)
     beam(P,H,Q,xx,yy,zz,.37*(1-j/23),i?c:s,W)
     P=xx;H=yy;Q=zz
    }
    stamp(pupil,x+X*d*cos(spin),y+.54*d*sin(spin),z+Z*d*cos(spin),3.14*k,3.14*k,i?s:c,A,spin)
   }
   star(x,y,z,7,l,env(a-1.79,.71,.26,.43))
  }else if(id===4){
   // Two strands of wind braid together into rising spirals.
   for(let i=0;i<2;i++){
    let P=x,Q=z,H=.23
    for(let j=1;j<=30;j++){
     const u=j/30,v=PI*i+u*10-t*5,d=(.27+u)*4.71*k
     const xx=x+X*d*sin(v)+Z*d*cos(v),yy=.23+u*k*9.2,zz=z+Z*d*sin(v)-X*d*cos(v)
     beam(P,H,Q,xx,yy,zz,.12+u*.68,c,.86*A)
     if(j%2===1)stamp(feather,xx,yy,zz,.41,.89,i?l:s,W,v)
     P=xx;H=yy;Q=zz
    }
    star(P,H,Q,2,l,A)
   }
  }else if(id===5){
   const u=sat((a+.16)/1.53),left=1-u*u,d=6*left,P=x-X*d,Q=z-Z*d,H=.84+left*13
   const fall=env(a+.22,1.83,.31,.32)
   stamp(sun,P,H,Q,4.84,4.84,c,fall*.78,t)
   stamp(rock,P,H,Q,3.23,3.23,c,fall,-t*2.18)
   for(let i=-2;i<=2;i++){
    const xb=4.4+i*1.39
    beam(P+X*i*.6,H,Q+Z*i*.6,P-X*xb,H+10,Q-Z*xb,.82,i%2?c:l,.88*fall,.01)
   }
   const dT=sat((a-1.35)/1.14)
   if(dT>0)for(let j=0;j<16;j++){
    const v=j*2.4,R=9*ease(dT),P=x+R*cos(v),Q=z+R*sin(v)
    const lift=.45+(1.67+5.36*rnd(j+13))*sin(PI*dT)
    stamp(rock,P,lift,Q,.81,1,c,A,j+t*5)
    beam(P,lift,Q,x,.54,z,.25,l,A*.7,.02)
   }
  }else if(id===6){
   // Three pairs of wings, above, beside and below a burning star.
   for(let i=-1;i<=1;i++)for(let side=-1;side<=1;side+=2){
    for(let j=0;j<10;j++){
     const u=j/9,d=side*(1.13+u*k*(7.36-abs(i)*2.24))
     const H=y+sin(u*PI)*.68+i*(.45+3.11*u*k)+sin(t*3)*u*.46
     stamp(feather,x+X*d,H,z+Z*d,side*.79,1.65+u*.53,i?c:l,.81*A,-side*(1.32-.58*i+.39*u))
    }
   }
   star(x,y,z,3.97,l,W);stamp(streak,x,y,z,.34,6,l,A)
  }else if(id===7){
   // A hovering water lily sheds petals from its rim.
   for(let i=0;i<14;i++){
    const v=i*tau/14+t*.62,d=(i%2?1.73:2.78)*k,P=x+X*d*sin(v),Q=z+Z*d*sin(v)
    stamp(petal,P,y+d*cos(v),Q,d*.6,d,i%2?c:s,.91*A,-v)
    const u=(rnd(i+8)+.68*t)%1,D=6.32*sin(v)+u*cos(v*2)
    stamp(petal,x+X*D,(y+cos(v)*3.56)*(1-u),z+Z*D,.33,.48,l,W*sin(PI*u),t*3+i)
   }
   star(x,y,z,1.83,l,A)
  }else if(id===8){
   const lift=(1-sat((a-.48)/.41))*6
   for(let i=-2;i<=2;i++){
    const d=i*2.78*k,H=5.41-.94*abs(i),P=x+X*d,Q=z+Z*d
    stamp(blade,P,H+lift,Q,.43*H,H,i%2?s:c,A,-i*.32)
    stamp(streak,P,H+lift,Q,.42,H*1.86,l,W,-i*.32)
    star(P,H*1.4+lift,Q,1.76,l,W)
   }
  }else{
   // A ridge heaves up along the last fault and splinters into embers.
   for(let i=-6;i<=6;i++){
    const d=i*1.32,H=(2.42+3.89*rnd(i+58))*k*scale,P=x+X*d,Q=z+Z*d
    stamp(flame,P,H,Q,1.44,H,l,A)
    stamp(rock,P,H*.57,Q,1.42,H,s,A,i*.073)
    star(P,.37,Q,2.71,c,W)
    const u=(rnd(i+13)+t*.7)%1
    stamp(rock,P+sin(t*5+i),H+u*3.4,Q,.66,.78,c,W*sin(u*PI),u*4+i)
   }
  }
 }
 function ultimate(t,id,rank,reach){
  const [c,l,s]=swatches[id]
  invoke(t,c,l,s,baseRadii[id]*reach)
  if(rank>1)constellation(t,id,rank,c,l,s)
  // The outer footprint follows the hit radius; the inner spectacle stays
  // within the orbit camera. Giant wings and the black hole scale gently.
  const k=(rank-1)/9
  span=1+(reach-1)*(id===3||id===6?.26:.68)
  rise=1+k*(id===3?.12:.33)
  if(t<2.7)magic[id](t,c,l,s)
  span=rise=1
  if(rank===10)echo(t,id,c,l,s)
  span=reach;rise=1+k*.53
  if(rank>1)domain(t,id,rank,c,l,s)
  if(t>0&&t<2.86)fragments(t,c,l,motes[id],id===3||id===7)
  span=rise=1
 }
 function footprint(r,tint,alpha){
  // Two radial bands follow the triangle mesh of sloped zones. A single
  // horizontal quad would leave most of the warning buried on a hill.
  if(!terrain)return ground(disk,0,.174,0,r,r,tint,alpha)
  const count=24,bands=r>3?2:1
  let q=0,b=1
  for(let j=1;j<=count;j++){
   const v=tau*j/count,Q=sin(v),B=cos(v)
   for(let k=0;k<bands;k++){
    if(!paint(disk,tint,alpha))return
    const a=k/bands,d=(k+1)/bands
    vertex(r*a*q,.174,r*a*b,.5+.5*a*q,.5+.5*a*b)
    vertex(r*d*q,.174,r*d*b,.5+.5*d*q,.5+.5*d*b)
    vertex(r*d*Q,.174,r*d*B,.5+.5*d*Q,.5+.5*d*B)
    vertex(r*a*Q,.174,r*a*B,.5+.5*a*Q,.5+.5*a*B)
   }
   q=Q;b=B
  }
 }
 function warning(age,r,red=0xfc122c,duration=1.2){
  const u=sat(age/duration),amber=0xff8439
  // Fixed outer boundary and charging inner band must agree with damage.
  footprint(r,red,.17+.23*u)
  circle(r,.19,.21,red,1.23)
  circle(r-.43,.19,.38,red,.84+.16*cos(age*23),age*.62,rune,24)
  circle(r*u,.19,.23,amber,1.0)
  for(let i=0;i<14;i++){
   const a=i*tau/14,x=sin(a)*r,z=cos(a)*r
   beam(x,.13,z,x,.24+.93*u,z,.16,red,.84,.015)
  }
 }
 function impact(age,r,tint=0xff1f13){
  const k=ease(age/.67),A=env(age,1.21,.044,.54)
  circle(r*k,.18,.81,tint,A)
  circle(r*k*.79,.19,.29,0xff8d22,A)
  star(0,.46,0,Math.min(5,r),tint,A*.72)
  for(let i=0;i<14;i++){
   const a=i*tau/14,q=sin(a),b=cos(a),x=r*k*q,z=r*k*b,h=1+3.86*rnd(i)
   beam(x,.22,z,q*.36,.19,b*.36,.33,tint,A,.06)
   stamp(rock,x*.83,.22+h*sin(PI*age/1.21),z*.83,.54,.73,0xff301b,A,age*4+i)
   stamp(flame,x,h*.54,z,.93,h*.72,tint,A)
  }
 }
 function arrival(age,tint=0xff1752){
  const d=env(age,2.42,.19,.71),r=2+ease(age/.87)*3.44
  circle(r,.19,.53,tint,d,age*.41,glyph,32)
  circle(r+.67,.19,.22,0xdc1a8c,d)
  for(let i=0;i<8;i++){
   const a=tau*i/8+age*2.45,x=r*sin(a),z=r*cos(a)
   arc(a,5.33,r,1.56,.17,7.35,.17,.37,i%2?0xac2fff:tint,d)
   fork(x,.33,z,x*1.14,11,z*1.14,.22,0xaf45ff,.76*d,i*13+floor(age*9)*13,1.24)
   star(x,.43,z,1.98,tint,d)
  }
  for(let i=0;i<75;i++){
   const u=(rnd(i)+.67*age)%1,a=tau*i/75+age,radius=1.9+3.2*rnd(i+61)
   stamp(ember,radius*sin(a),8*u,radius*cos(a),.091,.24,i%2?0xff4d16:0xfe356e,d*sin(u*PI),a)
  }
 }
 const events=[]
 function add(fn,p,span,param,aux,reach){
  // Keep boss telegraphs visible in a simultaneous two-spell burst.
  if(events.length===12){
   const index=events.findIndex(e=>e.fn!==warning&&e.fn!==ultimate)
   if(index<0&&fn!==warning&&fn!==ultimate)return
   events.splice(max(0,index),1)
  }
  events.push({fn,x:p.x,y:p.y||0,z:p.z,span,param,aux,reach,age:0})
 }
 function tick(dt){
  offset=0
  if(cam){
   const m=cam.matrixWorld.elements
   rx=m[0];ry=m[1];rz=m[2];ux=m[4];uy=m[5];uz=m[6];fx=m[8];fy=m[9];fz=m[10]
  }
  // Reserve the final part of the draw for ground warnings. Their coverage
  // dims other effects underneath them, even during simultaneous bursts.
  limit=data.length
  for(let i=events.length-1;i>=0;i--){
   const e=events[i]
   e.age+=dt
   if(e.age>=e.span)events.splice(i,1)
   else if(e.fn===warning)limit-=(touch?170:214)*stride*4
  }
  let newer=false
  for(let layer=0;layer<2;layer++){
   if(layer===1)limit=data.length
   for(let i=events.length-1;i>=0;i--){
    const e=events[i]
    if(offset>=limit)break
    if((e.fn===warning)!==(layer===1))continue
    ox=e.x;oy=e.y;oz=e.z
    weight=e.fn===ultimate?(newer?.34:e.param===3?.72:.86):1
    if(e.fn===ultimate)newer=true
    e.fn(e.fn===ultimate?e.age-.45:e.age,e.param,e.aux,e.reach)
   }
  }
  mesh.visible=offset>0
  if(offset){
   buf.clearUpdateRanges();buf.addUpdateRange(0,offset);buf.needsUpdate=true
   geo.setDrawRange(0,offset/(stride*4)*6)
  }
 }
 function clear(){events.length=0;mesh.visible=false;geo.setDrawRange(0,0)}
 function dispose(){clear();mesh.removeFromParent();geo.dispose();mat.dispose();map.dispose()}
 return {
  cast:(id,p,level=1,radiusScale)=>{
   const rank=min(10,max(1,level|0))
   const reach=Number.isFinite(radiusScale)?min(4,max(.1,radiusScale)):1+.1*(rank-1)
   add(ultimate,p,3.15+.08*(rank-1),Number.isInteger(id)&&magic[id]?id:0,rank,reach)
  },
  warn:(p,r,tint,duration=1.2)=>add(warning,p,duration,r,tint,duration),
  slam:(p,r,tint)=>add(impact,p,1.21,r,tint),
  spawn:(p,tint)=>add(arrival,p,2.42,tint),
  tick,clear,dispose
 }
}
