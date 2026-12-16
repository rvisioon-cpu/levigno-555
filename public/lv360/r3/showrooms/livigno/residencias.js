const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  up: 'M12 20V4M5 11l7-7 7 7',
  search: 'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  bed: 'M2 5v15m20 0v-8a3 3 0 0 0-3-3h-7v7M2 16h20M9 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  bath: 'M2 12h20M4 12v3a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-3M6 19l-1 2m13-2 1 2M5 12V5a2 2 0 0 1 4 0v1m-2 1h4',
  tour: 'M5 8c-2 1-3 2.4-3 4 0 3 4.5 5 10 5s10-2 10-5c0-1.6-1-3-3-4M9 14l3 3-3 3M12 3v7M8.5 6.5h7',
  floor: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
}
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'

export function residences(cover, viewer, close) {
  const units=JSON.parse(window.frameElement?.dataset.units || '[]')
  if(!units.length) return
  const section=document.createElement('section')
  section.className='unit-catalog'
  section.setAttribute('aria-labelledby','res-title')
  section.innerHTML=`
    <div class="res-heading">
      <h2 id="res-title">Departamentos</h2>
      <span class="res-total" aria-live="polite"></span>
    </div>
    <div class="res-tools">
      <label>${icon('search')}<input type="search" placeholder="Número" aria-label="Número de departamento" inputmode="numeric"></label>
      <label>${icon('floor')}<select aria-label="Piso de las fichas"><option value="">Pisos</option></select></label>
      <button type="button" class="res-up" aria-label="Volver arriba">${icon('up')}</button>
    </div>
    <div class="res-list"></div>
    <div class="res-empty" hidden>Sin resultados para esta búsqueda. <button type="button">Ver todos</button></div>
    <div class="res-end"><button type="button" class="res-up">Volver arriba ${icon('up')}</button></div>`
  const list=section.querySelector('.res-list')
  const select=section.querySelector('select'), input=section.querySelector('input')
  const empty=section.querySelector('.res-empty')
  const small=matchMedia('(max-width: 500px)')
  const adapt=()=>{
    input.placeholder=small.matches?'Número':'Buscar por número'
    select.options[0].text=small.matches?'Pisos':'Todos los pisos'
  }
  adapt()
  small.addEventListener('change',adapt)
  if(viewer)cover.closest('dialog').addEventListener('close',()=>small.removeEventListener('change',adapt),{once:true})
  for(const floor of new Set(units.map(u=>u.floorId))) select.add(new Option('Piso '+floor,floor))
  for(const u of units) {
    const {id, floorId, bedrooms, bathrooms, dimensions}=u
    const title=u.subtitle+' '+id
    const card=document.createElement('article')
    card.className='res-card'
    card.dataset.unit=id
    card.dataset.floorId=floorId
    card.innerHTML=`
      <a class="res-picture" href="/unidad/${id}?origen=recorridos" aria-label="Ficha de ${title}">
        <img loading="lazy" decoding="async" width="680" height="400" src="/lv360/r3/showrooms/livigno/fichas/${id}.jpg" alt="">
        <span>Piso ${floorId}</span>
        <h3>${title}</h3>
      </a>
      <div class="res-data">
        <span aria-label="Área ocupada">${dimensions.toFixed(2)} m²</span>
        <span>${icon('bed')}${bedrooms} dorm.</span>
        <span>${icon('bath')}${bathrooms} ${bathrooms===1?'baño':'baños'}</span>
      </div>
      <div class="res-actions">
        <a class="res-detail" href="/unidad/${id}?origen=recorridos" aria-label="Ver ficha de ${title}">Ver ficha ${icon('arrow')}</a>
        <a class="res-tour" href="/recorridos/${id}" aria-label="Recorrer ${title} en 360 grados">${icon('tour')} Recorrer 360°</a>
      </div>`
    if(viewer?.scene.tour===id) {
      const visit=card.querySelector('.res-tour')
      visit.setAttribute('aria-current','location')
      visit.onclick=event=>{if(!event.ctrlKey&&!event.metaKey){event.preventDefault();close()}}
    }
    list.append(card)
  }
  function filter() {
    const query=input.value.trim().replace(/^(?:flat|d[uú]plex|dpto\.?|departamento)\s*/i,'')
    let count=0
    for(const card of list.children) {
      card.hidden=!!(select.value && select.value!==card.dataset.floorId) || !card.dataset.unit.includes(query)
      if(!card.hidden)count++
    }
    section.querySelector('.res-total').textContent=count===units.length ? count+' fichas' : count+' de '+units.length
    empty.hidden=!!count
    section.querySelector('.res-end').hidden=count<4
  }
  input.oninput=select.onchange=filter
  empty.querySelector('button').onclick=()=>{select.value=input.value='';filter();input.focus()}
  if (viewer) {
    const exit=section.querySelector('.res-tools .res-up')
    exit.className='res-exit'
    exit.setAttribute('aria-label','Volver al recorrido')
    exit.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'
    exit.onclick=close
  }
  section.querySelectorAll('.res-up').forEach(button=>button.onclick=()=>{
    cover.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
    cover.querySelector('.menu-site').focus({preventScroll:true})
  })
  filter()
  cover.after(section)
  const back=new URLSearchParams(window.parent.location.search).get('unidad')
  if(!viewer && units.some(u=>u.id===back)){
    const card=list.querySelector('[data-unit="'+back+'"]')
    requestAnimationFrame(()=>{
      card.scrollIntoView({block:'center'})
      card.querySelector('.res-detail').focus({preventScroll:true})
    })
  }
  if(viewer)cover.closest('dialog').addEventListener('close',()=>section.remove(),{once:true})
}
