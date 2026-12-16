import { residences } from './residencias.js'
const base='/lv360/r3/showrooms/livigno/'
export const mark='<span class="livigno" role="img" aria-label="Livigno 555"></span>'
export const partner='<img class="partner" alt="Santa Cruz y Kayen Grupo Inmobiliario" src="'+base+'santa-cruz-kayen-white.png">'
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>'
const entries=[
 ['fachada','Edificio','Fachada y ascensores','fachada'],
 ['lobby','Áreas comunes','Lobby, gimnasio y patio','lobby'],
 ['aerea','Vistas aéreas','Entorno de Livigno','aerea'],
 ['azotea','Azotea','Terrazas y parrillas','azotea'],
 ['sotano-1','Sótanos','Estacionamientos','sotano']
]
function link(tour,id=''){
 return '/recorridos/'+tour+(id?'#'+id:'')
}
function directory(container,inside,close){
 const dialog=document.createElement('dialog')
 dialog.className='residences room-dialog'
 dialog.setAttribute('aria-label','Departamentos de Livigno 555')
 document.body.append(dialog)
 dialog.innerHTML='<div class="room-head">'+mark+'<button aria-label="Cerrar" class="dismiss"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><h2>Departamentos</h2><div class="rooms"></div>'
 dialog.querySelector('.dismiss').onclick=()=>dialog.close()
 dialog.onclick=ev=>{if(ev.target===dialog){let r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close()}}
 dialog.onclose=()=>dialog.remove()
 apartments(dialog.querySelector('.rooms'),inside,()=>{dialog.close();if(close)close()})
 dialog.showModal()
}
export function apartments(el,e,close){
 el.innerHTML='<div class="room-search"><label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><input type="search" placeholder="Buscar por número" inputmode="numeric" aria-label="Buscar departamento"></label><select aria-label="Filtrar por piso"><option value="">Todos los pisos</option></select></div><div class="count" aria-live="polite"></div><div class="apartments"></div>'
 const input=el.querySelector('input'),select=el.querySelector('select'),list=el.querySelector('.apartments')
 for(let n=2;n<=16;n++)select.add(new Option('Piso '+n,n))
 const update=()=>{
  const text=input.value.trim().replace(/^(?:flat|d[uú]plex|dpto\.?|departamento)\s*/i,'')
  let n=0
  list.replaceChildren()
  for(let i=2;i<=16;i++){
   if(select.value&&+select.value!==i)continue
   const row=document.createElement('div')
   row.className='room-row'
   const title=document.createElement('strong')
   title.textContent='Piso '+i
   row.append(title)
   for(let j=1;j<=3;j++){
    const id=String(i*100+j)
    if(!id.includes(text))continue
    const a=document.createElement('a')
    a.href=link(id)
    a.setAttribute('aria-label','Abrir '+(id==='1601'?'Dúplex ':'Flat ')+id)
    a.innerHTML='<span>'+(id==='1601'?'Dúplex ':'Flat ')+id+'</span>'+arrow
    if(e?.scene.tour===id){a.setAttribute('aria-current','location');a.onclick=event=>{event.preventDefault();close()}}
    row.append(a);n++
   }
   if(row.children.length>1)list.append(row)
  }
  el.querySelector('.count').textContent=n===0?'Sin coincidencias. Prueba otro número o piso.':n===1?'1 departamento':n+' departamentos'
  list.scrollTop=0
 }
 input.oninput=select.onchange=update
 input.onkeydown=ev=>{if(ev.key==='Enter'&&list.querySelectorAll('a').length===1)list.querySelector('a').click()}
 update()
}
export function catalog(el,e,close) {
 const inside=!!e
 el.innerHTML='<div class="mast">'+partner+'</div>'+
  '<div class="identity"><div class="eyebrow">San Miguel &nbsp; / &nbsp; Lima</div>'+mark+
  '<p>Av. de los Patriotas 555</p><div class="opening">'+
  (inside?'<button class="start">Volver al recorrido '+arrow+'</button>':'<a class="start" href="/recorridos/edificio">Iniciar recorrido '+arrow+'</a>')+
  '<button class="choose"><svg viewBox="0 0 24 24"><path d="M4 21V3h16v18M2 21h20M8 7h1m6 0h1M8 11h1m6 0h1m-6 10v-5h4v5"/></svg>Departamentos</button></div></div>'+
  '<section class="destinations"><div class="line"><h2>Recorridos</h2></div><div class="chapters"></div></section>'
 portal(el,inside)
 if(inside)el.querySelector('.start').onclick=close
 el.querySelector('.choose').onclick=()=>directory(el,e,close)
 for(const [id,title,description,img] of entries) {
  const a=document.createElement('a')
  a.href=link('edificio',id)
  a.innerHTML='<img alt="" src="'+base+img+'.webp"><span><strong>'+title+'</strong><small>'+description+'</small></span>'+arrow
  if(inside&&e.scene.tour==='edificio'){
   a.onclick=ev=>{
    if(ev.ctrlKey||ev.shiftKey||ev.metaKey)return
    ev.preventDefault();close()
    if(id===e.scene.id)document.getElementById('center').click()
    else e.go(id,'map')
   }
   if(id===e.scene.id)a.setAttribute('aria-current','location')
  }
  el.querySelector('.chapters').append(a)
 }
 residences(el,e,close)
}
export function landing(){
 document.body.className='home'
 document.title='Livigno 555 · Recorridos'
 const start=document.createElement('main')
 start.className='directory'
 document.body.replaceChildren(start)
 catalog(start)
}

export function portal(el,inside){
  const mast=el.querySelector('.mast')
  const btn=document.createElement('button')
  btn.type='button'
  btn.className='menu-site'
  btn.setAttribute('aria-label','Abrir menú')
  btn.setAttribute('aria-haspopup','dialog')
  btn.title='Menú'
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
  btn.onclick=()=>{
    if(parent===window) location.assign('/showroom')
    else parent.postMessage('livigno:menu',location.origin)
  }
  mast.prepend(btn)
  const from=new URLSearchParams(parent.location.search).get('ficha')
  if(from && /^(?:[2-9]|1[0-6])0[123]$/.test(from)){
    const back=document.createElement('a')
    back.className='unit-return'
    back.href='/unidad/'+from+'?origen=recorridos'
    back.textContent='Ficha '+from
    btn.after(back)
  }
  const line=el.querySelector('.line')
  line.insertAdjacentHTML('beforeend','<span class="line-detail">Edificio <i></i> 360°</span>')
  if(inside) mast.classList.add('in-view')
}
