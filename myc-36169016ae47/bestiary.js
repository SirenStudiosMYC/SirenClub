import * as T from './three.js'
import {mergeGeometries} from './buf.js'

// Each species shares one indexed skin and one animation library across the wave.
export const species={
 Saurian:{title:['Saurian','Reptiliano'],ink:0x69ffad,skill:3,speed:3.69,life:8.2,height:1.81},
 Infernal:{title:['Demon','Demonio'],ink:0xff6241,skill:6,speed:2.27,life:14,height:2.14},
 Seraph:{title:['Angel','Ángel'],ink:0xffda76,skill:0,speed:2.75,life:9.6,height:2.17}
}
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0),TAU=Math.PI*2
export function creature(id){
 const angel=id==='Seraph',lizard=id==='Saurian',demon=id==='Infernal'
 const rig=new T.Group(),bones=[],joint={},parts=[]
 function bone(name,parent,x,y,z){
  const b=new T.Bone();b.name=name;b.position.set(x,y,z)
  joint[name]=bones.length;bones.push(b);(parent?bones[joint[parent]]:rig).add(b)
 }
 bone('pelvis',null,0,.84,0)
 bone('Spine','pelvis',0,.12,0)
 bone('Head','Spine',0,.49,lizard?-.19:-.05)
 function shape(k,geo,c,p,q){
  if(q)geo.applyQuaternion(q)
  geo.translate(...p)
  const n=geo.attributes.position.count,col=new T.Color(c)
  const rgb=new Float32Array(3*n),indices=new Uint16Array(4*n),weights=new Float32Array(4*n)
  for(let i=0;i<n;i++){
   col.toArray(rgb,i*3);indices[4*i]=joint[k];weights[4*i]=1
  }
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  parts.push(geo)
 }
 const ball=(k,p,w,h,d,c,roll=0)=>shape(k,new T.SphereGeometry(1,10,7).scale(w,h,d),c,p,new T.Quaternion().setFromAxisAngle(V(0,0,1),roll))
 function tube(k,p1,p2,r1,r2,c,n=9){
  const a=V(...p1),b=V(...p2),d=b.clone().sub(a)
  shape(k,new T.CylinderGeometry(r2,r1,d.length(),n),c,a.add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(Y,d.normalize()))
 }
 const ink=angel?0x202647:lizard?0x0b3841:0x35152c
 const skin=angel?0xebeeff:lizard?0x1a936b:0x9f252c
 const plate=angel?0xe7ae48:lizard?0x92ba53:0x442034
 const rim=angel?0xffe7a4:lizard?0xb8f896:0xff5b21
 const eye=angel?0x86faff:lizard?0xffdc39:0xffc326
 const thigh=angel?0x44517e:lizard?0x116653:0x61192a
 const pelvis='pelvis',sp='Spine',head='Head'
 const width=demon?.305:angel?.206:.225
 ball(pelvis,[0,.84,.025],.2,.152,.164,ink)
 tube(sp,[0,.85,.01],[0,1.27,-.045],.148,width,skin)
 ball(sp,[0,1.27,-.037],width+.012,.186,.179,skin)
 tube(pelvis,[0,.848,0],[0,.915,0],.193,.179,plate)
 for(let j=0;j<4;j++)ball(sp,[0,.975+j*.076,-.14-j*.009],.117+j*.014,.063,.052,j%2?plate:rim)
 tube(sp,[0,1.33,-.05],[0,1.516,lizard?-.23:-.05],.136,.118,skin)
 const z=lizard?-.232:-.085
 ball(head,[0,1.555,z],.16,.188,.155,angel?plate:skin)
 if(lizard){
  ball(head,[0,1.524,-.375],.148,.096,.193,skin)
  ball(head,[0,1.446,-.356],.126,.059,.168,plate)
  ball(head,[0,1.475,-.412],.137,.018,.136,ink)
  for(let j=0;j<6;j++)tube(head,[0,1.68-j*.045,-.26+j*.041],[0,1.84-j*.045,-.159+j*.054],.058,.002,j%2?0xff9030:rim,6)
  for(let i=0;i<4;i++){
   const k='Tail'+i
   bone(k,i?'Tail'+(i-1):pelvis,0,i?-.132:0,i?.245:.085)
   const y=.84-.132*i,z=.085+.245*i
   tube(k,[0,y,z],[0,y-.132,z+.245],.133-i*.032,.101-i*.032,skin)
   tube(k,[0,y+.048,z+.072],[0,y+.196-i*.017,z+.16],.054-i*.009,0,plate,6)
  }
 }else if(angel){
  ball(head,[0,1.553,-.151],.128,.157,.121,ink)
  tube(head,[0,1.446,-.253],[0,1.681,-.25],.019,.031,plate,5)
  for(const [r,h] of [[.218,1.904],[.157,1.93]])
   shape(head,new T.TorusGeometry(r,.014,6,32),0xffdf71,[0,h,-.04],new T.Quaternion().setFromAxisAngle(V(1,0,0),1.37))
  for(let i=-3;i<=3;i++)tube(pelvis,[i*.043,.87,.085],[i*.082,.29+Math.abs(i)*.075,.22],.091,.014,i%2?skin:0xb6ceff,6)
 }else{
  ball(head,[0,1.445,-.156],.117,.116,.101,ink)
  tube(head,[0,1.464,-.212],[0,1.281,-.24],.06,0,plate,5)
  for(let i=-1;i<=1;i++)tube(head,[i*.063,1.617,-.188],[i*.076,1.78-.026*Math.abs(i),-.149],.052,.003,plate,6)
 }
 ball(sp,[0,1.287,-.234],.047,.081,.038,eye)
 for(const sign of [-1,1]){
  const s=sign,k=s>0?'Left':'Right',leg=k+'Leg',calf=k+'Calf',arm=k+'Arm',fore=k+'ForeArm',wing=k+'Wing'
  const x=(demon?.361:.262)*s
  bone(leg,pelvis,.112*s,-.02,0);bone(calf,leg,.025*s,-.374,-.058)
  bone(arm,sp,x,.353,-.031);bone(fore,arm,s*.079,-.30,.014)
  ball(sp,[s*width*.47,1.302,-.146],width*.63,.128,.105,skin,-s*.21)
  tube(leg,[.112*s,.825,0],[.137*s,.446,-.058],.125,.083,thigh)
  ball(calf,[.137*s,.446,-.058],.091,.11,.09,plate)
  tube(calf,[.137*s,.433,-.056],[.164*s,.104,.027],.092,.059,ink)
  tube(calf,[.14*s,.405,-.054],[.154*s,.277,-.025],.102,.081,skin)
  ball(calf,[.164*s,.075,-.061],.098,.074,.163,ink)
  for(let j=-1;j<2;j++)tube(calf,[.164*s+j*.048,.07,-.155],[.164*s+j*.065,.029,-.266],.034,.001,rim,5)
  ball(arm,[x,1.31,-.018],demon?.191:.13,.133,.15,plate)
  tube(arm,[x,1.301,-.02],[x+.079*s,1.013,-.017],demon?.147:.093,.078,skin)
  tube(fore,[x+.079*s,1.013,-.017],[x+.053*s,.842,-.242],demon?.119:.091,.061,thigh)
  tube(fore,[x+.077*s,.967,-.078],[x+.07*s,.914,-.151],.112,.094,plate)
  ball(fore,[x+.053*s,.827,-.247],.086,.106,.097,skin)
  for(let j=-1;j<=1;j++)tube(fore,[x+.053*s+j*.041,.8,-.294],[x+.04*s+j*.05,.718,-.377],.03,.001,rim,5)
  const ey=lizard?-.367:-.235
  ball(head,[s*.071,1.589,ey],.067,.041,.042,ink,.24*s)
  ball(head,[s*.068,1.588,ey-.027],.046,.017,.026,eye,.24*s)
  ball(head,[s*.084,1.634,ey+.011],.092,.028,.053,angel?rim:plate,.31*s)
  if(lizard){
   ball(head,[s*.062,1.568,-.525],.024,.013,.02,ink)
   for(let i=0;i<3;i++)tube(head,[s*.107,1.485,-.42+i*.05],[s*.118,1.429,-.42+i*.05],.018,0,0xffffc4,5)
   for(let i=0;i<3;i++)tube(head,[s*.12,1.598-i*.057,-.188],[s*.266,1.73-i*.082,-.022],.049,0,rim,5)
   continue
  }
  bone(wing,sp,s*.12,.336,.077)
  if(angel){
   tube(head,[s*.11,1.604,-.123],[s*.215,1.817,-.05],.04,.003,skin)
   tube(wing,[s*.108,1.28,.11],[s*.666,1.741,.212],.104,.046,plate)
   for(let j=0;j<10;j++){
    const x=.68-.039*j,y=1.68-.035*j
    const tip=[s*(1.12-.069*j),1.96-.144*j,.39+j*.027]
    tube(wing,[s*x,y,.24],tip,.092,.004,j%2?skin:0xb3d6ff,7)
    tube(wing,[s*(x-.104),y-.064,.17],[s*(x+.153),y-.09-j*.032,.22],.069,.004,j%2?rim:skin,7)
   }
  }else{
   const curve=[[.099,1.65,-.05],[.22,1.722,-.042],[.279,1.858,.018],[.238,1.995,.055],[.175,2.072,.012]]
   for(let i=0;i<4;i++){
    const f=([x,y,z])=>[s*x,y,z]
    tube(head,f(curve[i]),f(curve[i+1]),.09-i*.022,.068-i*.022,i<2?ink:rim)
   }
   for(let i=0;i<3;i++)tube(arm,[x+.04*s,1.399,.078-i*.086],[x+.216*s,1.666-i*.047,.115-i*.094],.063,.002,0xb93322)
   const root=[s*.623,1.727,.225]
   tube(wing,[s*.103,1.284,.113],root,.08,.044,plate)
   tube(wing,root,[s*.729,1.888,.22],.045,.001,rim)
   for(let j=0;j<4;j++){
    const a=[s*(1.045-.183*j),1.113-.074*j,.403+j*.04]
    tube(wing,root,a,.042,.004,ink)
    if(j<3){
     const pts=[root,a,[s*(.957-.183*j),1.292-.074*j,.411+j*.04],[s*(.862-.183*j),1.039-.074*j,.443+j*.04]]
     const g=new T.BufferGeometry().setFromPoints(pts.map(v=>V(...v)))
     g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute([.5,1,0,0,.5,.2,1,0],2))
     shape(wing,g,0x9b122b,[0,0,0])
    }
   }
  }
 }
 const surface=mergeGeometries(parts,false);parts.forEach(g=>g.dispose())
 const mat=new T.MeshStandardMaterial({name:'Ember'+id,vertexColors:true,roughness:angel?.39:.59,metalness:angel?.34:.14,side:T.DoubleSide})
 const skinObj=new T.SkinnedMesh(surface,mat);rig.add(skinObj);rig.updateMatrixWorld(true)
 skinObj.bind(new T.Skeleton(bones))
 const animations=[]
 for(const [clip,seconds] of Object.entries({Idle:2.3,Power:1.45,Walk:1.04,Run:.64,Crawl:.8,Attack:.64,Throw:.84,Hit:.26})){
  const tracks=[],n=16,move=['Walk','Run','Crawl'].includes(clip),hit=clip==='Hit',cast=['Attack','Throw','Power'].includes(clip)
  function track(k,fn,translate=false){
   const times=[],data=[]
   for(let i=0;i<=n;i++){
    const t=i/n,theta=TAU*t
    times.push(t*seconds)
    const val=fn(Math.sin(theta),Math.cos(theta),Math.sin(Math.PI*t),t)
    data.push(...(translate?val:new T.Quaternion().setFromEuler(new T.Euler(...val)).toArray()))
   }
   tracks.push(translate?new T.VectorKeyframeTrack(k+'.position',times,data):new T.QuaternionKeyframeTrack(k+'.quaternion',times,data))
  }
  track(pelvis,(s,c)=>[0,.84+(angel?.16+s*.068:move?.05*Math.abs(s):.017*s),0],true)
  track(sp,(s,c,b)=>[hit?b*.47:move?-.17:cast?-.22*b:.035*s,move?.149*s:cast?.24*b:0,0])
  track(head,(s,c,b)=>[move?.126+.05*c:hit?.31*b:.038*c,.085*s,0])
  for(const a of [-1,1]){
   const side=a>0?'Left':'Right'
   track(side+'Leg',(s,c)=>[angel?-.26+.08*a*c:move?.58*s*a:0,0,.09*a])
   track(side+'Calf',(s,c)=>[angel?-.32:move?-.77*Math.max(0,-a*c):0,0,0])
   track(side+'Arm',(s,c,b,t)=>[hit?-.42*b:cast?b*(1.87+.76*Math.sin(TAU*t)):move?-.525*a*s+.16:.12+.07*c,0,a*(angel?.42+.17*c:.076)])
   track(side+'ForeArm',(s,c,b)=>[cast?.39*b:move?.42-.29*a*s:.066*s,0,0])
   if(!lizard)track(side+'Wing',(s,c)=>[0,a*(angel?-.23+.52*s:-.36+.21*s),a*(angel?.18*c:.084*c)])
  }
  if(lizard)for(let j=0;j<4;j++)track('Tail'+j,(s,c)=>[.028*c,.21*(s*Math.cos(j*.7)+c*Math.sin(j*.7)),0])
  animations.push(new T.AnimationClip(clip,seconds,tracks))
 }
 return {scene:rig,animations}
}
