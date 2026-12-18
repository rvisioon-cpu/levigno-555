import {landing} from './showrooms/livigno/marca.js'
import { build, theme } from './core/model.js'
// Retain the event ID across iframe reloads in this tab, never across different tours.
function trackReadyTours(viewer) {
  const visits = new Map();
  viewer.events.addEventListener('ready', () => {
    const tour = viewer.scene?.tour;
    if (!tour || !viewer.model.tours.has(tour) || visits.has(tour)) return;
    if (!globalThis.crypto?.randomUUID) return;
    const key = 'livigno-tour-visit:' + tour;
    let id = crypto.randomUUID();
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) id = saved;
      else sessionStorage.setItem(key, id);
    } catch { /* Storage can be disabled; in-viewer deduplication still works. */ }
    visits.set(tour, id);
    const width = window.innerWidth;
    const deviceType = width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
    fetch('/api/analytics/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({path: '/recorridos/visita/' + tour, deviceType, eventId: id}),
      keepalive: true,
    }).then(response => response.ok ? response.json() : null)
      .then(result => { if (!result?.success) visits.delete(tour); })
      .catch(() => visits.delete(tour));
  });
}
const $ = (id) => document.getElementById(id)
const notice = (text) => {
  $('status').textContent = text
  $('status').hidden = !text
}
const get = async (url) => {
  const res = await fetch(url)
  if (!res.ok) throw Error('No se pudo abrir ' + url)
  return res.json()
}
try {
  const url = new URL(window.parent.location.href)
  if(url.pathname.startsWith('/lv360/'))url.pathname='/recorridos'
  url.pathname=url.pathname.replace(/\/index\.html$/, '/')
  const isHome=['/','/recorridos','/recorridos/'].includes(url.pathname)&&!url.searchParams.has('tourId')&&!url.searchParams.has('tour')&&!url.hash
  if(isHome){
    const t=theme(await get('/lv360/r3/themes/livigno.json'))
    for(const [k,v] of Object.entries(t)) document.documentElement.style.setProperty('--'+k,v)
    landing()
  }else{
  const
    list = await get('/lv360/r3/showrooms/index.json')
  const id = url.searchParams.get('proyecto') || list.default
  if (!list.projects.includes(id)) throw Error('Showroom desconocido')
  const model = build(await get('/lv360/r3/showrooms/' + id + '/project.json'))
  const selected = url.searchParams.get('tema') || model.p.theme
  if (!list.themes.includes(selected) || model.p.id !== id)
    throw Error('Revisar tema y proyecto')
  const t = theme(await get('/lv360/r3/themes/' + selected + '.json'))
  for (const [k, v] of Object.entries(t))
    document.documentElement.style.setProperty('--' + k, v)
  document.title = t.brand + ' · Recorridos'
  $('boot').firstElementChild.setAttribute('aria-label', t.brand)
  $('project').textContent = t.brand
  $('symbol').textContent = t.symbol

  const [{engine},{web},{xr}]=await Promise.all([import('./core/engine.js'),import('./adapters/web.js'),import('./adapters/xr.js')])
  const { scene, empty, plan } = model.resolve(url)
  const owner = model.tours.get(scene.tour)
  if (owner.voice) model.p.voice = owner.voice
  const e = engine(model, t, $('view'), $('audio'), notice)
  trackReadyTours(e)
  web(e, list, $)
  xr(e, $)
  if (await e.go(scene.id, 'initial', empty)) {
    if (plan) e.openPlan(plan)
    else if (
      url.searchParams.get('panel') === 'pisos' &&
      model.isLift &&
      scene.tour === model.p.base
    )
      e.openFloors()
  }
  }
} catch (error) {
  $('boot').hidden = true
  document.body.classList.add('unavailable')
  const unknown=error.message.includes('recorrido ')||error.message.includes('Showroom desconocido')
  notice(unknown ? 'Este recorrido no está disponible.' : /WebGL/i.test(error.message) ? 'Activa la aceleración gráfica del navegador para ver el recorrido.' : 'No pudimos abrir el recorrido. Comprueba la conexión e inténtalo de nuevo.')
  $('home-link').hidden=false
  $('retry').hidden = unknown
  $('retry').onclick = () => location.reload()
  console.error(error)
}
