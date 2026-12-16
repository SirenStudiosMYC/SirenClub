// Save only the menu and presentation preferences, never the progression record.
const slot='myc.preferences.1'
const maxima=[3,4,3,6,10,10,10,10,1,1,1,1]
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
function defaults(touch){
 return [touch?1:2,2,touch?1:2,3,10,8,9,8,0,+!reduce,+!reduce,0]
}
export function preferences(touch,opts){
 const values=defaults(touch)
 let muted=false
 try{
  const saved=JSON.parse(localStorage.getItem(slot))
  if(saved&&Array.isArray(saved.values)){
   saved.values.forEach((n,i)=>{if(Number.isInteger(n)&&n>=0&&n<=maxima[i])values[i]=n})
   muted=!!saved.muted
  }
  const motion=localStorage.getItem('myc-motion')
  if(['0','1'].includes(motion))values[9]=+motion
 }catch{}
 if(opts.has('lang'))values[8]=+(opts.get('lang')==='es')
 const save=()=>{try{localStorage.setItem(slot,JSON.stringify({values,muted}));return true}catch{return false}}
 function change(id,dir){
  if(id===-1){
   const initial=defaults(touch)
   initial[8]=values[8];values.splice(0,values.length,...initial);muted=false
  }else if(id===-2)muted=!muted
  else {
   const n=maxima[id]+1
   values[id]=id>=8?(values[id]+dir+n)%n:Math.min(n-1,Math.max(0,values[id]+dir))
   if(id===0)values[1]=values[2]=values[0]
   if(id===4)muted=false
  }
  if(id===9||id===-1)Draft.saveMotion(!!values[9])
  save()
 }
 return {values,save,change,get muted(){return muted}}
}
const path=[
 '<path d="M6 2L22 12 6 22Z" fill="currentColor" stroke="none"/>',
 '<circle cx="12" cy="7.1" r="5"/><path d="M3 22V17L8 14H16L21 17V22Z"/>',
 '<path d="M2 6.5L12 1 22 6.5V17L12 23 2 17ZM2 6.5L12 12 22 6.5M12 12V23M7 4L17 9"/>',
 '<path d="M1 5L8.3 1.5 15.7 5 23 1.5V19L15.7 22.5 8.3 19 1 22.5ZM8.3 1.5V19M15.7 5V22.5"/>',
 '<path d="M9 1H15L15.5 4 18 5.5 21 5 23 10 20.5 12 21 15 22 17 18 21 15 20 12 23 8 21 7 19 3 19 1 14 3 12 1 8 5 4 8 5Z"/><circle cx="12" cy="12" r="4"/>',
 '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12H22"/>'
]
export function icon(i){
 return '<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.85">'+path[i]+'</svg>'
}
export function setupOptions(home,options){
 const {say,preview,prefs,adjust}=options
 let page=preview==='audio'?1:preview==='general'?2:0,active=0
 function render(){
  const names=[say('Quality preset','Calidad gráfica'),say('Render scale','Escala de renderizado'),say('Reflections','Reflejos'),say('Brightness','Brillo'),
   say('Master volume','Volumen general'),say('Music','Música'),say('Effects','Efectos'),say('Ambience','Ambiente'),
   say('Language','Idioma'),say('Camera shake','Sacudida de cámara'),say('Menu motion','Movimiento del menú'),say('FPS counter','Contador de FPS')]
  const levels=[say('Low','Baja'),say('Medium','Media'),say('High','Alta'),'Ultra']
  const value=i=>{
   const v=prefs.values[i]
   if(i===0||i===2)return levels[v]
   if(i===8)return v?'Español':'English'
   if(i>=9)return v?say('On','Sí'):say('Off','No')
   return (i===1?70+v*15:i===3?70+v*10:v*10)+'%'
  }
  const rows=[0,1,2,3].map(j=>{
   const id=page*4+j, v=prefs.values[id],n=id<4?maxima[id]+1:10
   const decrease=say('Decrease','Reducir')+' '+names[id],increase=say('Increase','Aumentar')+' '+names[id]
   let bars=''
   if(id<8)bars='<i>'+Array.from({length:n},(_,k)=>'<b class="'+(k<v+(id<4?1:0)?'on':'')+'"></b>').join('')+'</i>'
   return '<div class="pref-row'+(j===active?' highlighted':'')+'" data-setting="'+id+'"><span>'+names[id]+'</span><div><button aria-label="'+decrease+'" data-pref="minus'+id+'">‹</button><output aria-live="polite">'+value(id)+bars+'</output><button aria-label="'+increase+'" data-pref="plus'+id+'">›</button></div></div>'
  }).join('')
  const tabs=[say('Graphics','Gráficos'),'Audio',say('General','General')].map((n,i)=>'<button data-pref="tab'+i+'" aria-pressed="'+(page===i)+'">'+n+'</button>').join('')
  const mute=page===1?'<button data-pref="mute">'+(prefs.muted?say('Unmute','Activar audio'):say('Mute','Silenciar'))+'</button>':''
  const contents='<header>'+icon(4)+'<h2>'+say('Options','Opciones')+'</h2>'+mute+'</header><nav>'+tabs+'</nav><section>'+rows+'</section><footer><button data-pref="reset">'+say('Restore defaults','Restablecer')+'</button><button data-go="home">'+say('Done','Listo')+'</button></footer>'
  let article=home.querySelector('.preferences')
  if(!article){home.innerHTML='<article class="preferences"></article>';article=home.firstElementChild}
  article.innerHTML=contents
 }
 const select=i=>{active=(i+4)%4;for(const [j,a] of [...home.querySelectorAll('[data-setting]')].entries())a.classList.toggle('highlighted',active===j)}
 function turn(i){
  const next=(i+3)%3
  if(page===next)return
  const focus=home.querySelector('[data-pref]:focus')
  Gates.run(()=>{
   page=next;active=0;render()
   if(focus)home.querySelector('[data-pref="tab'+page+'"]').focus({preventScroll:true})
  },'quick')
 }
 home.addEventListener('click',e=>{
  const k=e.target.closest('[data-pref]')?.dataset.pref
  if(!k)return
  if(k.startsWith('tab'))return turn(+k.slice(-1))
  else{
   if(k==='mute')adjust(-2)
   else if(k==='reset')adjust(-1)
   else {const id=Number(k.match(/\d+$/)[0]);active=id%4;adjust(id,k.startsWith('plus')?1:-1)}
   render()
  }
  if(e.detail===0)home.querySelector('[data-pref="'+k+'"]')?.focus({preventScroll:true})
 })
 function key(e){
  const k=e.code
  if(k==='Tab'||(k==='Enter'&&document.activeElement?.matches('.preferences button')))return
  if(['KeyQ','KeyE'].includes(k))turn(page+(k==='KeyE'?1:-1))
  else if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(k))select(active+(['ArrowUp','KeyW'].includes(k)?-1:1))
  else if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){adjust(page*4+active,['ArrowLeft','KeyA'].includes(k)?-1:1);render()}
  else if(k==='KeyM'){adjust(-2);render()}
  else if(k==='Enter')home.querySelector('[data-go=home]').click()
  else return
  e.preventDefault()
 }
 return {render,key}
}

