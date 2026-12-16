import {icon,setupOptions} from './preferences.js'
import {mark} from './mark.js'
// Profile shared by the title, reward animation and actual equipment.
export const cities=['Néopolis','Jardines de Liria','Auralis','Órbita','Plaza Meridian','Caldera']
export const realm=i=>(i+profile.map)%cities.length
export const heroes=['MYC','Aureo','Obsidian','AzureBunny']
export const heroName=id=>({MYC:'Dions',Aureo:'MYC',Obsidian:'Obsidian',AzureBunny:'Azure Bunny'})[id]
export const kitFor=id=>profile.kit[heroes.indexOf(id)]
const slot='myc.arc.1'
export const profile={kit:[0,1,1,4],map:0,mode:0,axe:0,gun:0,owned:[],chests:1,cleared:0}
try{
 const p=JSON.parse(localStorage.getItem(slot))
 if(p&&Array.isArray(p.owned)){
   profile.owned=p.owned.filter(Number.isInteger)
   // Preserve existing two-character inventories and unlocked maps.
   if(Array.isArray(p.kit))heroes.forEach((_,i)=>{
     if(Number.isInteger(p.kit[i])&&p.kit[i]>=0&&p.kit[i]<6)profile.kit[i]=p.kit[i]
   })
   for(const [k,n] of Object.entries({map:5,chests:99999,cleared:63}))profile[k]=Math.min(n,Math.max(0,p[k]|0))
 }
}catch{}
export function persist(){try{localStorage.setItem(slot,JSON.stringify(profile))}catch{}}
const labels=['Old School','Golden Katana','Vesper','Lobo','Helix','Pulsar']
export const itemName=i=>labels[i]
export const modelName=i=>['OldSchool','Kintsugi','Vesper','Lobo','Helix','Pulsar'][i]
const style=[
 ['Axe','Hacha'],['Katana','Katana'],['Pistol','Pistola'],['Shotgun','Escopeta'],['Pulse rifle','Rifle de pulsos'],['Plasma cannon','Cañón de plasma']
]
const tips=[
 ['Chain kills in 3 s to fuel the flames.','Encadena bajas en 3 s para avivar el fuego.'],
 ['Hold attack for precision shots.','Mantén el ataque para disparos precisos.'],
 ['Hits a group at short range.','Alcanza a varios rivales de cerca.'],
 ['Rapid pulses pierce up to three targets.','Cada pulso atraviesa hasta tres rivales.'],
 ['Plasma explodes on contact.','El plasma estalla al impactar.']
]
// Compact skyline marks keep the world picker legible without loading scenery.
const panoramas=[
 ['#5cffe7','M0 64V41H18V28H27V43H36V22H44V8H53V32H60V17H71V1H79V21H85V39H98V15H106V30H112V10H120V64Z','M73 5V44M76 5V44M46 16H51M46 20H51M46 24H51M46 28H51M99 21H105M99 26H105'],
 ['#94ef89','M0 64V51H16V42H39V32H64V23H100V29H113V48H120V64Z','M50 45H119M30 54H100M69 39H116M89 24V13M83 16L89 7L95 16ZM67 27V20M61 22L67 12L73 22ZM109 38V26M102 30L109 18L116 30Z'],
 ['#4deaff','M0 64V53Q22 47 35 49Q45 45 47 23Q53 43 62 47Q69 43 78 2Q87 41 96 45Q103 29 108 16Q115 49 120 50V64Z','M42 37H52M69 31H86M68 35H88M65 40H92M70 25H84M60 46H98M100 39H116M98 43H118'],
 ['#ee99ff','M0 64V54H18V35L32 30V51H56V10L70 18V48H86V7L100 2V43H112V29L120 24V64Z','M10 37Q133 0 116 27Q98 47 12 43M18 25Q119 13 120 49M8 58Q69 64 120 34M94 14V38'],
 ['#ffb050','M0 64V30H14V16H32V37H51V50H61V18H64V11H67V6H73V11H76V18H79V45H90V27H98V9H118V51H120V64Z','M69 1V7M70 20V46M65 20V46M75 20V46M93 30H116V43H93ZM10 30H43V45H10Z'],
 ['#ff7655','M0 64L23 46L38 27L53 44L67 41L81 19H92L108 39L120 35V64Z','M69 47L84 24L82 37L90 43L85 55M90 24L97 37L106 45M78 9L74 4M86 11V1M93 8L99 2']
]
function worldLabel(i,name){
 const [color,sky,lines]=panoramas[i]
 return '<strong style="--tint:'+color+'">0'+(i+1)+(profile.cleared&(1<<i)?' ◆':'')+'</strong><span>'+name+'</span>'+
  '<svg aria-hidden="true" style="--tint:'+color+'" viewBox="0 0 120 64" preserveAspectRatio="none"><path d="'+sky+'" fill="currentColor" fill-opacity=".36" stroke="currentColor"/><path d="'+lines+'" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'
}
export function title(screen,options){
 const {say,current,play,lang,chooseMap,object,preview}=options
 let tab=['options','audio','general'].includes(preview)?'options':preview==='maps'?'maps':preview==='characters'?'character':preview==='arsenal'?'arsenal':'home',notice=''
 const home=document.createElement('div');home.className='arc';screen.append(home)
 const inner=screen.querySelector('.duo-inner')
 const button=(key,text,active)=>'<button data-go="'+key+'"'+(active===undefined?'':' aria-pressed="'+active+'"')+'>'+text+'</button>'
 const settings=setupOptions(home,options)
 let row=0
 const highlight=i=>{
  row=(i+5)%5
  for(const [j,b] of [...home.querySelectorAll('[data-row]')].entries())b.classList.toggle('lit',j===row)
 }
 home.addEventListener('pointermove',e=>{const b=e.target.closest('[data-row]');if(b&&row!==+b.dataset.row)highlight(+b.dataset.row)})
 home.addEventListener('focusin',e=>{if(e.target.hasAttribute('data-row'))highlight(+e.target.dataset.row)})
 inner.insertAdjacentHTML('afterbegin',mark)
 inner.insertAdjacentHTML('beforeend',button('home',''))
 function render(){
  const back=button('home',say('Back','Volver')),start=button('play',say('Play','Jugar'))
  inner.querySelector('p').textContent=say('Select your character','Elige tu personaje')
  inner.querySelector('.duo-go').textContent=say('Play','Jugar')
  inner.querySelector('[data-go=home]').textContent=say('Back','Volver')
  screen.dataset.tab=tab
  inner.hidden=tab!=='character'
  home.hidden=tab==='character'
  const portrait=heroName(current())
  if(tab==='home'){
   const rows=[['play',say('Play','Jugar')],['character',say('Character','Personaje')],['arsenal','Arsenal'],['maps',say('Maps','Mapas')],['options',say('Options','Opciones')]]
   const audioLabel=options.muted()?say('Muted','Silencio'):say('Sound','Audio')
   const arrow='<svg width="16" height="20" viewBox="0 0 16 20" fill="none"><path d="M5 3L12 10 5 17" stroke="currentColor" stroke-width="2.4"/></svg>'
   const hint=options.touch?say('Drag to rotate  /  Tap to zoom','Arrastra para girar  /  Toca para acercar'):say('Drag to rotate   /   Scroll to zoom','Arrastra para girar   /   Rueda para acercar')
   home.innerHTML=mark+'<main>'+rows.map(([k,n],i)=>'<button data-go="'+k+'" data-row="'+i+'" style="--order:'+i+'"><span>'+icon(i)+'</span>'+n+arrow+'</button>').join('')+'</main>'+
   '<div class="stage-settings">'+button('lang',icon(5)+lang())+button('sound','<i class="eq"><b></b><b></b><b></b><b></b><b></b></i><span>'+audioLabel+'</span>')+'</div>'+
   '<button class="district" data-go="maps"><i></i><span><em>'+say('District','Distrito')+' '+String(profile.map+1).padStart(2,'0')+'</em>'+cities[profile.map]+'</span></button>'+
   '<div class="hero-switch"><div>'+button('prev',arrow)+button('character',portrait)+button('next',arrow)+'</div><small>'+hint+'</small></div>'
   home.querySelector('[data-go=sound]').classList.toggle('silent',options.muted())
   home.querySelector('[data-go=prev]').ariaLabel=say('Previous character','Personaje anterior')
   home.querySelector('[data-go=next]').ariaLabel=say('Next character','Personaje siguiente')
   screen.dataset.chosen=current()
   highlight(row)
  }else if(tab==='options')settings.render()
  else if(tab==='maps'){
   home.innerHTML='<article><small>MYC &nbsp; / &nbsp; '+say('Maps','Mapas')+'</small><h2>'+say('Starting world','Mundo inicial')+'</h2><div class="arc-grid">'+cities.map((n,i)=>button('map'+i,worldLabel(i,n),i===profile.map)).join('')+'</div><p>'+say('A portal opens every 10 waves.','Se abre un portal cada 10 rondas.')+'</p><footer>'+back+start+'</footer></article>'
  }else if(tab==='arsenal'){
   const which=kitFor(current())
   home.innerHTML='<article><small>'+portrait+' &nbsp; / &nbsp; '+say('ARSENAL','ARSENAL')+'</small><h2>'+itemName(which)+'</h2><div class="arc-grid">'+labels.map((name,i)=>button('kit'+i,'<span>'+name+'</span><em>'+say(...style[i])+'</em>',i===which)).join('')+'</div><p>'+say(...tips[Math.max(0,which-1)])+'</p><footer>'+back+start+'</footer></article>'
  }
  object(tab==='arsenal'?modelName(kitFor(current())):null)
 }
 screen.addEventListener('click',e=>{
  const k=e.target.closest('[data-go]')?.dataset.go
  if(!k)return
  notice=''
  if(k==='play')return play.click()
  if(k==='prev'||k==='next'){options.swap(k==='prev'?-1:1);refreshHero();return}
  if(k==='lang')return options.changeLanguage()
  else if(k==='sound'){
    const toggle=home.querySelector('[data-go=sound]'),off=options.sound()
    toggle.classList.toggle('silent',off)
    toggle.querySelector('span').textContent=off?say('Muted','Silencio'):say('Sound','Audio')
    return
  }
  else if(/^kit[0-5]$/.test(k)){profile.kit[heroes.indexOf(current())]=Number(k[3]);persist()}
  else if(/^(map)\d+$/.test(k)){
    const [,key,num]=k.match(/^(\D+)(\d+)$/);profile[key]=Number(num)
    if(key==='map')chooseMap()
    persist()
  }else return Gates.run(()=>{tab=k;render()})
  render()
 })
 render()
 function refreshHero(){
   screen.dataset.chosen=current()
   const b=home.querySelector('.hero-switch [data-go=character]')
   if(b)b.textContent=heroName(current())
 }
 return {optionKey:settings.key,tab:()=>tab,row:()=>row,move:d=>highlight(row+d),accept:()=>home.querySelector('[data-row="'+row+'"]')?.click(),back:()=>{if(tab!=='home'){Gates.run(()=>{tab='home';render()})}else highlight(0)},refreshHero,refresh:render}
}
