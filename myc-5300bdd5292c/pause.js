import {mark} from './mark.js'
import {icon,setupOptions} from './preferences.js'

const paths={
 controls:'M7 6h10q3 0 4 5l1 6q-1 4-4 1l-3-3H9l-3 3q-3 3-4-1l1-6q1-5 4-5ZM6 11h4M8 9v4m7-2h.5M18 9h.5',
 home:'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
 credits:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20ZM12 16v-5h-1m1-4v.6m-2 8.5h4',
 back:'M21 12H4m7-7-7 7 7 7',
 retry:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
 exit:'M10 3H4v18h6m-2-9h13m-5-5 5 5-5 5',
 next:'M9 5l7 7-7 7'
}
const glyph=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
function guide(say,touch,gun){
 const moves=touch?[
  [say('Left thumb','Pulgar izquierdo'),say('Move · push to the edge to sprint','Moverte · al borde para correr')],
  [say('Drag on right','Arrastrar a la derecha'),say('Look, even while attacking','Mirar incluso al atacar')],
  ['+ / −',say('Camera zoom','Zoom de cámara')],
  [say('Jump ×2','Salto ×2'),say('Double jump','Doble salto')],
  [say('Attack','Ataque'),gun?say('Hold to keep firing','Mantén para seguir disparando'):say('Strike on the ground or in the air','Golpear en tierra o en el aire')],
  [say('Tap quickly','Toques rápidos'),say('Escape a grab','Escapar de un agarre')]
 ]:[
  ['W A S D',say('Move','Moverte')],['Shift / Ctrl',say('Sprint / walk','Correr / caminar')],
  [say('Mouse','Ratón'),say('Look around','Mirar alrededor')],
  [say('Click / F','Clic / F'),gun?say('Hold to fire','Mantén para disparar'):say('Attack · also in midair','Atacar en tierra o en el aire')],
  [say('Space ×2','Espacio ×2'),say('Double jump','Doble salto')],['E',say('Dodge','Esquivar')],['Q / X',say('Ultimates','Definitivas')],
  [say('Wheel / ±','Rueda / ±'),say('Camera zoom','Zoom de cámara')],['V',say('City ride','Paseo por la ciudad')],['K',say('Camera shake','Sacudida de cámara')],
  [say('Tap Space','Repetir espacio'),say('Escape a grab','Escapar de un agarre')],['Esc / P',say('Pause','Pausa')]
 ]
 return '<dl class="guide-rows">'+moves.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl>'
}

export function pauseScreen(menu,actions){
 const {say,info,resume,leave}=actions
 const host=document.createElement('div');host.className='arc';menu.append(host)
 const settings=setupOptions(host,actions)
 let page='pause',previous='resume'
 const button=(key,label,art=key)=>'<button data-action="'+key+'"><span>'+(art==='resume'?icon(0):art==='options'?icon(4):glyph(art))+'</span>'+label+glyph('next')+'</button>'
 const backButton=()=>button('back',say('Back','Volver'))
 const goHome=()=>button('home',say('Main menu','Volver al inicio'))
 function render(next,focus){
  page=menu.dataset.tab=next
  const {wave,level,kills,score,city,hero,weapon,lang,touch,gun}=info()
  menu.hidden=false;document.body.classList.add('suspended')
  const name={pause:say('Paused','En pausa'),over:say('Defeat','Derrota'),confirm:say('Return to title?','¿Volver al inicio?'),credits:say('Credits','Créditos'),options:say('Options','Opciones'),controls:say('Controls','Controles')}[next]
  menu.setAttribute('aria-label',name)
  const stats='<aside class="run-status"><div class="run-city">'+icon(3)+city+'</div><div class="run-wave">'+say('Wave','Oleada')+' <b>'+String(wave).padStart(2,'0')+'</b></div>'+
   '<div class="run-hero">'+hero+' <small>'+say('Lv.','Nv.')+' '+level+'</small></div><div class="run-weapon">'+weapon+'</div>'+
   '<dl><div><dt>'+say('Kills','Bajas')+'</dt><dd>'+kills+'</dd></div><div><dt>'+say('Score','Puntos')+'</dt><dd>'+score+'</dd></div></dl></aside>'
  if(next==='options')settings.render()
  else if(next==='pause'||next==='over'){
   const rows=next==='pause'?button('resume',say('Resume','Continuar'))+button('options',say('Options','Opciones'))+button('controls',say('Controls','Controles'))+button('credits',say('Credits','Créditos')):button('retry',say('Retry','Reintentar'))
   host.innerHTML='<div class="pause-main">'+mark+'<h2>'+name+'</h2><nav class="run-actions">'+rows+goHome()+'</nav></div>'+stats+
    '<button data-action="language">'+icon(5)+(lang==='es'?'English':'Español')+'</button>'
  }else{
   let content,footer=backButton()
   if(next==='confirm'){
    content='<p>'+say('This run will end. Your character, equipment and settings will be kept.','Terminará esta partida. Conservarás tu personaje, tu equipo y tus ajustes.')+'</p>'
    footer=button('back',say('Cancel','Cancelar'))+button('leave',say('Return to title','Ir al inicio'),'exit')
   }else if(next==='controls')content=guide(say,touch,gun)
   else content='<p>Mixamo · CH02, Megan, Remy · Idle / Standing Idle</p>'+
   '<p><a href="https://sketchfab.com/3d-models/retro-cyberpunk-vending-machine-f87c57bf1b0743f78966fb1e535940a7" rel="noopener noreferrer" target="_blank">Retro cyberpunk vending machine</a> · franklin clodfelter<br>'+
   '<a href="https://sketchfab.com/3d-models/cyberpunk-noodle-kiosk-environment-prop-443d2448daf441ffa7cfdcce8169610e" rel="noopener noreferrer" target="_blank">Cyberpunk Noodle Kiosk</a> · Marina Belov<br>'+
   'Sketchfab · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · '+
   say('Adapted geometry, materials and scale.','Geometría, materiales y escala adaptados.')+'</p>'
   host.innerHTML='<section class="run-sheet"><h2>'+name+'</h2>'+content+'<nav class="run-actions">'+footer+'</nav></section>'
  }
  const target=host.querySelector('[data-action="'+focus+'"]')||host.querySelector('button[aria-pressed=true],button[data-action]')
  target?.focus({preventScroll:true})
 }
 function open(next,focus){
  const swap=()=>render(next,focus)
  if(Gates.busy)swap()
  else Gates.run(swap,next==='pause'&&menu.hidden?'quick':'full')
 }
 function back(){
  if(page==='over')return
  if(page==='pause')return Gates.run(resume,'quick')
  open('pause',previous)
 }
 host.addEventListener('click',e=>{
  const target=e.target.closest('button')
  if(!target)return
  const k=target.dataset.action
  if(target.dataset.go==='home'||k==='back'||k==='resume')return back()
  if(k==='language'){actions.adjust(8);render(page,'language');return}
  if(k==='leave'||k==='retry'||(page==='over'&&k==='home'))return Gates.run(()=>leave(k==='retry'),'load')
  if(!k)return
  previous=k;open(k==='home'?'confirm':k)
 })
 function key(e){
  if(menu.hidden)return
  const code=e.code
  if(code==='Escape'||code==='KeyP'){e.preventDefault();back();return}
  const nodes=[...host.querySelectorAll('button,a[href]')],index=nodes.indexOf(document.activeElement)
  if(code==='Tab'){e.preventDefault();nodes[(index+nodes.length+(e.shiftKey?-1:1))%nodes.length]?.focus();return}
  if(page==='options'){settings.key(e);return}
  const dir=({ArrowUp:-1,ArrowLeft:-1,KeyW:-1,ArrowDown:1,ArrowRight:1,KeyS:1})[code]
  if(dir){e.preventDefault();nodes[(index+nodes.length+dir)%nodes.length]?.focus()}
 }
 return {key,open,back}
}

