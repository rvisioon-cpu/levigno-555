import { preferences } from '../core/preferences.js'
import {catalog,mark,apartments} from '../showrooms/livigno/marca.js'
import { elevatorPanel } from '../core/metal.js'
import * as T from '../vendor/three.js'
import { norm } from '../core/model.js'
import { vector } from '../core/engine.js'
export function web(e, list, $) {
  const { model: m, camera, room, events } = e,
    p = m.p
  const stage = $('stage'),
    spots = $('spots'),
    sheet = $('sheet'),
    content = $('content')
  const foldKey='rv360:'+p.id+':folded'
  const icon = (d) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'
  $('audio').innerHTML =
    icon('M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12') +
    icon('M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6') +
    icon('M5 9a8 8 0 1 1 1 9M5 3v6h6')
  $('screen').innerHTML = icon('M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6')
  $('screen').hidden = !document.fullscreenEnabled
  $('screen').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  const glyph = {
    lift: 'M3 21h18M5 21V7h14v14M12 7v14M8 4l2-2 2 2m2-2 2 2 2-2',
    arrow: 'M4 15l8-8 8 8',
    exit: 'M10 4H4v16h6M8 12h13l-4-4m4 4-4 4',
    vr: 'M5 5h14l3 4v8l-2 2h-5l-3-4-3 4H4l-2-2V9zM7 12h1m8 0h1',
    stairs: 'M3 19h6v-5h5V9h6V4',
    flight: 'M12 21V3M5 10l7-7 7 7',
    eye: 'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M4 3l16 18',
    show: 'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    door: 'M4 21h16M6 21V4h12v17M14 12h1',
    compare: 'M4 4h16v16H4zM12 2v20M6 9l3-3m-3 8 4-4m-4 8 4-4',
    compass:
      'M4 19V11a8 8 0 0 1 16 0v8M7 19V11a5 5 0 0 1 10 0v8M10 19V11a2 2 0 0 1 4 0v8',
  }
  $('symbol').innerHTML = mark
  $('center').innerHTML = icon('M12 2v4m0 12v4M2 12h4m12 0h4M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M10 12h4m-2-2v4')
  $('center').onclick = () => {
    if(!e.scene || e.busy)return
    e.look = norm(e.look + e.scene.view[0] - e.heading())
    e.pitch=e.scene.view[1]
    e.zoom=1
    e.resize()
  }
  $('hide').innerHTML = icon(glyph.eye)
  $('reveal').innerHTML = icon(glyph.show)
  function clean(on) {
    document.body.classList.toggle('clean', on)
    $('reveal').hidden = !on
  }
  $('hide').onclick = () => clean(true)
  $('reveal').onclick = () => clean(false)
  $('floors').innerHTML = icon(glyph.lift) + 'Pisos'
  $('vr').innerHTML = icon(glyph.vr) + 'VR'
  $('return').innerHTML = icon(glyph.exit)
  $('collapse').innerHTML = icon('M5 12h14')
  document.body.classList.toggle(
    'folded',
    preferences.getItem(foldKey) === '1',
  )
  $('collapse').onclick = () => {
    document.body.classList.add('folded')
    preferences.setItem(foldKey, '1')
    $('collapse').hidden = true
  }
  const el = (tag, parent, text) => {
    const node = document.createElement(tag)
    parent.append(node)
    if (text) node.textContent = text
    return node
  }
  function button(label, action, current = false, parent = content) {
    const b = el('button', parent, label)
    if (current) b.setAttribute('aria-current', 'true')
    b.onclick = () => {
      sheet.close()
      action()
    }
    return b
  }
  function popup(title) {
    sheet.classList.remove('lift-panel', 'map-panel', 'catalog','residences')
    content.inert=false
    sheet.querySelector('h2').textContent = title
    content.replaceChildren()
    if (!sheet.open) sheet.showModal()
    sheet.scrollTop=0
  }
  $('close').onclick = () => sheet.close()
  sheet.onclick = (ev) => {
    const box = sheet.getBoundingClientRect()
    if (
      ev.target === sheet &&
      (ev.clientX < box.left ||
        ev.clientX > box.right ||
        ev.clientY < box.top ||
        ev.clientY > box.bottom)
    )
      sheet.close()
  }
  const descriptions={hide:'Vista limpia',center:'Centrar vista',screen:'Pantalla completa',vr:'Realidad virtual',collapse:'Plegar plano'}
  for(const [id,label] of Object.entries(descriptions))$(id).title=label
  $('brand').title='Ver todos los recorridos'
  $('units').onclick=()=>{
    popup('Departamentos')
    sheet.classList.add('residences')
    
    apartments(content,e,()=>sheet.close())
  }
  $('brand').onclick = () => {
    popup('Recorridos')
    sheet.classList.add('catalog')
    catalog(content, e, () => sheet.close())
  }
  function floors(shortcut=true) {
    popup('Ascensor')
    sheet.classList.add('lift-panel')
    const current = m.landings.get(e.scene.id) || m.floors.get(e.scene.id)
    const display = el('div',content)
    display.className = 'lift-display'
    display.innerHTML = mark
    const info = el('div',display)
    const label = el('span',info)
    const detail = el('b',info)
    const grid = el('div',content)
    grid.className = 'keypad'
    grid.setAttribute('role','group')
    grid.setAttribute('aria-label','Selecciona un piso')
    const board = elevatorPanel(p.floors, e.theme)
    board.canvas.setAttribute('aria-hidden','true')
    grid.append(board.canvas)
    const caption = f => f.units?.join(' · ') || f.destination || f.name
    let active, chosen
    function show(f, selected = false) {
      active = f
      chosen = selected
      const level = f || current
      label.textContent = level ? (f ? level.name : 'Ascensor · ' + level.name) : 'Ascensor'
      detail.textContent = f ? caption(f) : 'Elige un piso'
      board.paint(selected ? f.hall : current?.hall, null, f?.hall)
    }
    const resize = new ResizeObserver(() => show(active, chosen))
    resize.observe(grid)
    sheet.addEventListener('close', () => resize.disconnect(), { once: true })
    show()
    for (const { f, x, y, w, h } of [...board.cells].sort((a,b) => a.y-b.y || a.x-b.x)) {
      const b = el('button',grid)
      b.style.left = x / board.width * 100 + '%'
      b.style.top = y / board.height * 100 + '%'
      b.style.width = w / board.width * 100 + '%'
      b.style.height = h / board.height * 100 + '%'
      b.dataset.floor = f.hall
      b.setAttribute('aria-label', f.name+' · '+caption(f)+(current === f ? ' · Piso actual' : ''))
      if (current === f) {
        b.setAttribute('aria-current','true')
        b.disabled = true
      }
      b.onfocus = () => { if (!content.inert) show(f) }
      b.onpointermove = ev => {
        if (ev.pointerType === 'mouse' && !content.inert && active !== f) show(f)
      }
      b.onblur = b.onpointerleave = () => { if (!content.inert) show() }
      b.onclick = async () => {
        if (e.busy || b.disabled || content.inert) return
        content.inert = true
        show(f, true)
        if (!e.reduced) await new Promise(done => setTimeout(done,150))
        if (!sheet.open || !b.isConnected) return
        sheet.close()
        await e.selectFloor(f.hall,shortcut)
      }
    }
  }

  e.openFloors = floors
  sheet.addEventListener('close', () => {
    content.inert = false
  })
  events.addEventListener('boarding', () => {
    document.body.classList.add('in-cabin')
  })
  events.addEventListener('floors', () => {
    if (!e.xr) floors(false)
  })
  $('floors').onclick = () => floors(true)
  function plan(parent, mapped, mini) {
    const node = el('div', parent)
    node.className = 'plan'
    node.style.aspectRatio = mapped.width + '/' + mapped.height
    node.style.setProperty('--ratio', mapped.width / mapped.height)
    const image = new Image()
    node.dataset.plan = 'loading'
    node.setAttribute('aria-busy', 'true')
    node.inert = true
    image.onload = () => {
      node.style.backgroundImage = 'url("' + mapped.src + '")'
      node.dataset.plan = 'ready'
      node.removeAttribute('aria-busy')
      node.inert = false
    }
    image.onerror = () => {
      node.dataset.plan = 'error'
      node.inert=false
      node.setAttribute('aria-label','Plano no disponible. Selecciona el ambiente en la lista.')
      node.removeAttribute('aria-busy')
    }
    image.src = mapped.src
    mapped.pins.forEach(([id, x, y], i) => {
      const current = id === e.scene.id
      const b = mini
        ? el('span', node, current ? '▲' : '')
        : button(String(i + 1), () => e.go(id, 'map'), current, node)
      if (mini) b.className = 'pin' + (current ? ' here' : '')
      b.style.left = x + '%'
      b.style.top = y + '%'
      b.title = m.scenes.get(id).name
      b.setAttribute('aria-label', b.title)
    })
  }
  e.openPlan = (map = m.pins.get(e.scene.id)) => {
    if (!map) return
    const unit=m.tours.get(map.tour)
    popup(unit.name+' · '+(map.floor==='AZ'?'Azotea':'Piso '+map.floor))
    sheet.classList.add('map-panel')
    const tabs = el('div', content)
    tabs.className = 'tabs'
    if (e.plans().length > 1)
      for (const level of e.plans()) {
        const tab=button(level.name,()=>{},map===level,tabs)
        tab.onclick=()=>e.openPlan(level)
      }
    plan(content, map, false)
    const grid = el('div', content)
    grid.className = 'grid'
    map.pins.forEach(([id],i)=>{
      const b=button('',()=>e.go(id,'map'),id===e.scene.id,grid)
      el('span',b,String(i+1).padStart(2,'0'))
      el('strong',b,m.scenes.get(id).name)
      b.onpointerenter=b.onfocus=()=>content.querySelectorAll('.plan button')[i].classList.add('focus')
      b.onpointerleave=b.onblur=()=>content.querySelectorAll('.plan button')[i].classList.remove('focus')
    })
  }
  $('mini').onclick = () => {
    document.body.classList.remove('folded')
    preferences.removeItem(foldKey)
    $('collapse').hidden = false
    e.openPlan()
  }
  $('compare').onclick = ev => {
    const span=ev.target.closest('span')
    if (span && (span===ev.currentTarget.lastElementChild)===e.empty) return
    e.swap()
  }
  let markers = [],
    pin
  function sync() {
    const s = e.scene,
      t = m.tours.get(s.tour),
      map = m.pins.get(s.id)
    const entry = m.entries.get(s.id)
    const stop = m.floors.get(s.id)
    const landing=m.landings.get(s.id)
    const strip=$('hallways')
    strip.replaceChildren()
    strip.hidden=!landing?.units
    if(landing?.units){
      el('span',strip,landing.name)
      for(const unit of landing.units){
        const door=p.doors.find(d=>d.plate===unit)
        const b=el('button',strip,unit)
        b.dataset.hall=door.hall; b.dataset.yaw=door.out[0]; b.title='Ver puerta '+unit
        b.setAttribute('aria-label',b.title)
        b.onclick=async()=>{
          if(e.busy)return
          if(door.hall!==e.scene.id && !(await e.go(door.hall,'map')))return
          e.look=norm(e.look+door.out[0]-e.heading())
          e.pitch=-5;e.zoom=1;e.resize()
        }
      }
    }
    const target=entry?.hall || (map && map.passage)
    $('return').hidden = !target
    $('return').onclick = () => {if(entry)e.go(target); else if(target)e.go(target,'return')}
    $('title').textContent = s.name
    const parent=map?t.name:landing?.name
    document.title=[e.theme.brand,parent!==s.name?parent:null,s.name].filter(Boolean).join(' · ')
    $('return').setAttribute('aria-label',entry?'Salir al pasillo':'Volver al edificio')
    $('mini').setAttribute('aria-label','Ampliar plano de '+t.name)
    $('collapse').hidden = !map || document.body.classList.contains('folded')
    $('mini').title = map?.name || ''
    const section=map ? t.name+'   /   '+(map.floor==='AZ'?'Azotea':'Piso '+map.floor) : s.section
    $('section').textContent=section+(map&&s.shared?'   /   Vista única':'')
    $('place').dataset.location=s.tour
    $('stage').dataset.scene=s.id
    $('compare').hidden = !s.alternate
    $('compare').setAttribute(
      'aria-label',
      e.empty ? 'Ver amoblado' : 'Ver entregable',
    )
    $('compare').setAttribute('aria-pressed', String(e.empty))
    $('compare').innerHTML =
      '<span>'+icon('M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M3 17v-5a2 2 0 1 1 4 0v2h10v-2a2 2 0 0 1 4 0v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm3 2v2m12-2v2')+'Amoblado</span><span>'+icon('M3 20V4h18v16H3zm0 0 5-5h8l5 5M8 15V9h8v6M3 4l5 5m8 0 5-5')+'Entregable</span>'
    $('floors').hidden=!m.isLift||s.tour!==p.base
    $('floors').innerHTML=icon(glyph.lift)+(m.landings.has(s.id)?'Ascensor':'Pisos')
    $('units').hidden=s.tour!==p.base
    $('stage').dataset.landing=m.landings.has(s.id)?'yes':'no'
    $('mini').hidden = !map
    $('mini').replaceChildren()
    if (map) {
      el('span', $('mini'), e.plans().length>1?map.name:'Plano · '+t.id)
      plan($('mini'), map, true)
    }
    pin = $('mini').querySelector('.here')
    const url = new URL(window.parent.location.href)
    url.pathname=url.pathname.replace(/\/index\.html$/,'/')
    url.searchParams.delete('panel')
    if (/^\/recorridos\/[\w-]+\/?$/.test(url.pathname)) {
      url.pathname = '/recorridos/' + t.id
      url.searchParams.delete('tour')
    } else url.searchParams.set('tour', t.id)
    if (url.searchParams.has('tourId')) url.searchParams.set('tourId', t.ficha)
    if (e.empty) url.searchParams.set('version', 'entregable')
    else url.searchParams.delete('version')
    url.hash = s.slug || s.id

    window.parent.history.replaceState(window.parent.history.state, '', url)
    spots.replaceChildren()
    markers = e.actions().map((a) => {
      const label =
        {
          plate: a.door?.plate,
          lift: '↕  Pisos',
          exit: '',
          flight: '↑',
          puerta: '⇧',
          escalera: '↗',
        }[a.kind] || '⌃'
      const b = button(label, a.run, false, spots)
      b.dataset.to = a.to
      b.className = a.kind
      if(a.kind==='plate')b.setAttribute('aria-label','Entrar al '+a.door.plate)
      b.title = a.name
      if(a.kind!=='plate')b.setAttribute('aria-label',a.kind==='exit'?'Salir al pasillo':a.name)
      if (a.door) b.dataset.material = a.door.material
      if(a.kind==='lift'){
        b.dataset.to='ascensor'
        if(a.side) b.dataset.side=a.side
      }
      if (a.kind === 'plate') b.dataset.brand = 'LIVIGNO 555'
      if (a.kind !== 'plate') {
        b.innerHTML = icon(
          {
            lift: glyph.lift,
            exit: glyph.exit,
            puerta: glyph.door,
            escalera: glyph.stairs,
            flight: glyph.flight,
          }[a.kind] || glyph.arrow,
        )
        if (a.kind !== 'exit')
          el('span', b, a.kind === 'lift' ? 'Ascensor' : a.name).className = 'dest'
        b.removeAttribute('title')
      }
      if (a.kind === 'plate')
        b.style.width = Math.max(78, a.door.span * 480) + 'px'
      return { b, dir: vector(a.at) }
    })
  }
  events.addEventListener('busy', () => {
    stage.dataset.ready = 'false'
    $('brand').disabled = true
    if(sheet.open)sheet.close()
    $('home-link').hidden = true
    $('retry').hidden = true
    document.body.classList.toggle('changing', !!e.scene)
    $('compare').setAttribute('aria-busy', String(e.actionMode === 'swap'))
    spots.hidden = true
    document.querySelector('nav').inert = true
  })
  for (const name of ['ready', 'error'])
    events.addEventListener(name, () => {
      document.body.classList.remove('in-cabin', 'changing', 'starting')
      $('boot').hidden = true
      $('retry').hidden = name !== 'error'
      $('home-link').hidden=name!=='error'||!!e.scene
      $('retry').onclick = () => e.retry?.()
      $('compare').removeAttribute('aria-busy')
      if (e.scene) {
        sync()
        $('brand').disabled = false
      }
      stage.dataset.ready = String(!!e.scene)
      spots.hidden = false
      document.querySelector('nav').inert = false
    })
  e.webFrame = () => {
    camera.updateMatrixWorld()
    if (pin)
      pin.style.transform =
        'translate(-50%,-50%) rotate(' + (e.heading() - (e.scene.mapNorth ?? e.scene.axis ?? 0)) + 'deg)'
    if(!$('hallways').hidden){
      for(const key of $('hallways').querySelectorAll('button')){
        const active=String(key.dataset.hall===e.scene.id&&Math.abs(norm(+key.dataset.yaw-e.heading()))<32)
        if(key.getAttribute('aria-pressed')!==active)key.setAttribute('aria-pressed',active)
      }
    }
    const placed = []
    for (const { b, dir } of markers) {
      const v = dir.clone().applyQuaternion(room.quaternion).project(camera)
      b.hidden =
        e.busy || v.z > 1 || v.z < 0 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1
      if (!b.hidden) {
        const w = b.classList.contains('plate')
          ? 63
          : b.classList.contains('lift')
            ? (innerWidth <= 540 && b.dataset.side ? 39 : 74)
            : 29
        const x = T.MathUtils.clamp(
          ((1 + v.x) * innerWidth) / 2,
          w,
          innerWidth - w,
        )
        const low = innerHeight < 470 ? 88 : 104,
          high = Math.max(
            low,
            innerHeight - (innerWidth < 701 && innerHeight > 470 ? 161 : innerHeight<470?108:119),
          )
        const base = T.MathUtils.clamp(((1 - v.y) * innerHeight) / 2, low, high)
        let y = base
        for (let i = 0; i < markers.length * 2 + 4; i++) {
          const proposal = base + Math.ceil(i / 2) * 58 * (i % 2 ? -1 : 1)
          if (proposal < low || proposal > high) continue
          if (
            innerWidth - x < (innerHeight <= 540 ? 136 : 230) &&
            proposal < (innerHeight <= 540 ? 172 : innerWidth <= 700 ? 246 : 334) &&
            !$('mini').hidden &&
            !document.body.classList.contains('folded')
          )
            continue
          if (
            !placed.some(
              (v) =>
                Math.abs(v.x - x) < v.w + w && Math.abs(v.y - proposal) < 57,
            )
          ) {
            y = proposal
            break
          }
        }
        placed.push({ x, y, w })
        if (e.scene.id==='fachada') {
          const edge=String(innerWidth-x<(innerWidth<=355 ? 134 : innerWidth<=700 ? 146 : 177))
          if(b.dataset.edge!==edge)b.dataset.edge=edge
        }
        b.style.left = x + 'px'
        b.style.top = y + 'px'
        b.style.setProperty(
          '--offset',
          T.MathUtils.clamp(x, 93, innerWidth - 93) - x + 'px',
        )
      }
    }
  }
  const aim = (x, y) => {
    e.look = norm(e.look + x)
    e.pitch = T.MathUtils.clamp(e.pitch + y, -84, 84)
  }
  const pointers = new Map()
  function distance(){
    const [a,b]=pointers.values()
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  }
  stage.onpointerdown = ev => {
    if(ev.target.closest('button'))return
    stage.setPointerCapture(ev.pointerId)
    pointers.set(ev.pointerId,ev)
  }
  stage.onpointermove = ev => {
    const prev = pointers.get(ev.pointerId)
    if(!prev)return
    const pinch=pointers.size===2, d=pinch?distance():0
    pointers.set(ev.pointerId,ev)
    if(pinch){
      if(d>2)e.zoom=T.MathUtils.clamp(e.zoom*d/Math.max(2,distance()),.5,1.55)
      e.resize()
    }else if(pointers.size===1){
      const scale=camera.fov/innerHeight
      aim((prev.clientX-ev.clientX)*scale,(ev.clientY-prev.clientY)*scale)
    }
  }
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=ev=>pointers.delete(ev.pointerId)
  stage.onwheel = (ev) => {
    e.zoom = T.MathUtils.clamp(e.zoom + ev.deltaY * 0.001, 0.5, 1.55)
    e.resize()
  }
  window.addEventListener('keydown', (ev) => {
    if (sheet.open || e.xr || e.busy || !e.scene) return
    if (ev.key === 'Escape') clean(false)
    if (ev.key === 'Home') $('center').click()
    if (['+','-','='].includes(ev.key) && !ev.ctrlKey && !ev.metaKey) {
      e.zoom=T.MathUtils.clamp(e.zoom+(ev.key==='-'?.1:-.1),.5,1.55)
      e.resize()
    }
    const k = {
      ArrowLeft: [-6, 0],
      ArrowRight: [6, 0],
      ArrowDown: [0, -5],
      ArrowUp: [0, 5],
    }[ev.key]
    if (k) aim(...k)
  })
  stage.onclick = (ev) => {
    if (!e.travel || e.travel.board.material.opacity < 0.95) return
    const ray = new T.Raycaster()
    ray.setFromCamera(
      {
        x: (2 * ev.clientX) / innerWidth - 1,
        y: 1 - (2 * ev.clientY) / innerHeight,
      },
      camera,
    )
    const hit = ray.intersectObject(e.travel.board)[0]
    if (hit) hit.object.userData.action(hit)
  }
  window.addEventListener('resize', e.resize)
  const abort = new AbortController()
  window.addEventListener('pagehide', ev => { if (!ev.persisted) abort.abort() })
  window.parent.addEventListener('hashchange', () => {
    if (e.busy || !e.scene) return
    const hash = window.parent.location.hash.slice(1)
    if (hash && m.scenes.get(hash)?.tour === e.scene.tour && hash !== e.scene.id)
      e.go(hash, 'map')
  }, { signal: abort.signal })
}
