import * as T from './three.js'

// Axis-aligned worlds, except for the four inward curb arcs in the junction.
// Share the exact dimensions between the collision solver, HUD and hologram.
const curb=23.65,radius=11.8
export function arenaShape(junction,extended){
 const xMax=junction?17:16.55,zMax=extended?37:17
 const sideEnd=junction?curb-Math.sqrt(radius*radius-(curb-zMax)**2):xMax
 function distance(x,z){
  x=Math.abs(x);z=Math.abs(z)
  const gap=Math.min(xMax-x,zMax-z)
  return junction?Math.min(gap,Math.hypot(curb-x,curb-z)-radius):gap
 }
 function keep(p,r,origin){
  p.x=T.MathUtils.clamp(p.x,r-xMax,xMax-r)
  p.z=T.MathUtils.clamp(p.z,origin-zMax+r,origin+zMax-r)
  if(!junction)return p
  const x=curb-Math.abs(p.x),z=curb-Math.abs(p.z-origin)
  if(x<radius+r&&z<radius+r){
   const depth=(radius+r)/Math.hypot(x,z)-1
   if(depth>0){p.x-=Math.sign(p.x)*x*depth;p.z-=Math.sign(p.z-origin)*z*depth}
  }
  return p
 }
 return {xMax,zMax,sideEnd,junction,keep,distance}
}

// One inward-facing surface. When the camera leaves the arena, the back
// of the near wall disappears instead of covering the player.
function skin({xMax,zMax,sideEnd,junction}){
 const positions=[],uv=[],indices=[]
 let u=0,lastX,lastZ
 function point(x,z){
  const base=positions.length/3
  if(base)u+=Math.hypot(x-lastX,z-lastZ)
  lastX=x;lastZ=z
  const h=junction&&Math.min(Math.abs(x),Math.abs(z))>9.021?.14:0
  positions.push(x,h-.021,z,x,h+2.82,z)
  uv.push(u,-.021,u,2.82)
  if(base)indices.push(base-2,base,base+1,base-2,base+1,base-1)
 }
 if(!junction){
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]])point(x*xMax,z*zMax)
 }else{
  const a=Math.asin((curb-zMax)/radius)
  for(let i=0;i<4;i++){
   const cs=[1,0,-1,0][i],sn=[0,1,0,-1][i]
   const put=(x,z)=>point(x*cs-z*sn,x*sn+z*cs)
   if(!i)put(-sideEnd,-zMax)
   for(const x of [-9.024,-9.02,9.02,9.024,sideEnd])put(x,-zMax)
   for(let j=1;j<=16;j++){
    const angle=a+(Math.PI/2-2*a)*j/16
    put(curb-radius*Math.cos(angle),-curb+radius*Math.sin(angle))
   }
  }
 }
 // Whole hexagon columns at the join.
 const factor=Math.round(u/.52)*.52/u
 for(let i=0;i<uv.length;i+=2)uv[i]*=factor
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
 return g
}

export function arenaField(world){
 const uniforms={clock:{value:0},player:{value:new T.Vector2()}}
 const shader=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
   varying vec2 surface,ground;
   void main(){
    surface=uv;ground=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 surface,ground;
   uniform float clock;
   uniform vec2 player;
   float hex(vec2 p){
    vec2 cell=vec2(1.,1.73205);
    vec2 a=mod(p,cell)-cell*.5;
    vec2 b=mod(p+cell*.5,cell)-cell*.5;
    vec2 d=abs(dot(a,a)<dot(b,b)?a:b);
    return .5-max(d.x,dot(d,vec2(.5,.8660254)));
   }
   void main(){
    float x=surface.x,h=max(0.,surface.y);
    float d=distance(player,ground);
    float nearField=1.-smoothstep(.35,5.2,d);
    float alert=1.-smoothstep(.55,2.9,d);
    float fade=1.-smoothstep(.48+nearField*.96,1.46+nearField*1.31,h);
    float edge=hex(surface/.52);
    float aa=max(.002,fwidth(edge));
    float line=1.-smoothstep(.012,.016+aa,edge);
    float scan=exp(-17.*abs(h-2.85*fract(.41*clock)));
    float wave=sin(7.*d-5.*clock-3.*h)*.5+.5;
    float stripe=1.-smoothstep(.013,.027+fwidth(h),abs(h-.092));
    float bars=step(.47,fract(x/.52+h*1.57))*step(.17,h)*(1.-step(.28,h));
    float energy=exp(-5.8*h);
    float opacity=(.035+.11*nearField+line*(.13+.41*nearField)
       +energy*.46+scan*(.16+.29*nearField)+bars*.6+stripe*.93+alert*wave*.17)*fade;
    vec3 color=mix(vec3(.055,.77,1.),vec3(1.,.31,.035),alert);
    color=mix(color,vec3(.62,1.,.97),(.38*energy+.38*line+.24*wave)*(1.-alert));
    color=mix(color,mix(vec3(.8,1.,1.),vec3(1.,.89,.41),alert),stripe+.24*scan);
    gl_FragColor=vec4(color,min(.98,opacity));
   }`
 })
 const field=new T.Mesh(new T.BufferGeometry(),shader)
 field.name='Arena perimeter';field.renderOrder=2
 world.add(field)
 const notice=document.createElement('div')
 notice.id='field-edge';notice.hidden=true;notice.setAttribute('role','status')
 document.body.append(notice)
 let shape,origin=0
 function set(next,z){
  if(!shape||shape.junction!==next.junction||shape.zMax!==next.zMax){
   field.geometry.dispose();field.geometry=skin(next)
  }
  shape=next;origin=field.position.z=z;notice.hidden=true
 }
 function tick(time,p,lang,hide,drive){
  field.visible=!drive
  uniforms.clock.value=time%100
  uniforms.player.value.set(p.x,p.z-origin)
  const blocked=!hide&&!drive&&shape.distance(p.x,p.z-origin)<(notice.hidden?.85:1.14)
  if(blocked&&notice.lang!==lang){
   notice.lang=lang;notice.textContent=lang==='es'?'Límite de la arena':'Arena boundary'
  }
  if(notice.hidden===blocked)notice.hidden=!blocked
 }
 return {set,tick,keep:(p,r)=>shape.keep(p,r,origin)}
}
