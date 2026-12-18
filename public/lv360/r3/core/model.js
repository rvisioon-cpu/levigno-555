export const VERSION = '0.2.0-preview.2'
export const norm = (y) => (((y % 360) + 540) % 360) - 180
const validId = (s) => typeof s === 'string' && /^[\w-]+$/.test(s)
const name = (s) => typeof s === 'string' && s.trim().length > 0
function check(ok, msg) {
  if (!ok) throw Error('Configuración inválida · ' + msg)
}
function index(list, key = 'id') {
  const map = new Map()
  for (const item of list) {
    const id = item[key]
    check(validId(id) && !map.has(id), key + ' ' + id)
    map.set(id, item)
  }
  return map
}
const angle = (a) =>
  Array.isArray(a) &&
  a.length === 2 &&
  a.every(Number.isFinite) &&
  Math.abs(a[0]) <= 180 &&
  Math.abs(a[1]) <= 90
const path = (s) =>
  name(s) && !s.includes('..') && !/^[/\\]/.test(s) && !/[\\:%?#]/.test(s)
export function theme(t) {
  check(name(t.brand) && name(t.symbol) && name(t.font), 'marca')
  for (const k of ['accent', 'ink', 'panel', 'paper', 'metal', 'wood'])
    check(/^#[0-9a-f]{6}$/i.test(t[k]), k)
  const light = (c) =>
    c
      .slice(1)
      .match(/../g)
      .reduce((sum, x, i) => {
        const a = parseInt(x, 16) / 255
        return (
          sum +
          [0.2126, 0.7152, 0.0722][i] *
            (a <= 0.04045 ? a / 12.92 : ((a + 0.055) / 1.055) ** 2.4)
        )
      }, 0.05)
  for (const [a, b] of [
    ['accent', 'ink'],
    ['paper', 'panel'],
  ])
    check(light(t[a]) / light(t[b]) >= 4.5, 'contraste ' + a)
  return t
}
export function build(p) {
  check(
    p.engine === VERSION &&
      validId(p.id) &&
      validId(p.theme) &&
      typeof p.preview === 'boolean',
    'versión, identidad o modo',
  )
  check(!p.voice || path(p.voice), 'voz')
  const scenes = index(p.scenes),
    tours = index(p.tours),
    fichas = index(p.tours, 'ficha'),
    plans = index(p.plans),
    floors = index(p.floors, 'hall'),
    pins = new Map()
  check(tours.has(p.base), 'recorrido base')
  const names = new Map()
  for (const s of scenes.values()) {
    check(
      s.shared == null ||
        (typeof s.shared === 'boolean' && !(s.shared && s.alternate)),
      'vista compartida ' + s.id,
    )
    check(s.mapView == null || angle(s.mapView), 'encuadre de plano ' + s.id)
    if (s.liftDoors != null)
      check(
        (floors.has(s.id) || s.call) && Array.isArray(s.liftDoors) &&
        s.liftDoors.length === 2 && s.liftDoors.every(angle),
        'puertas de ascensor ' + s.id,
      )
    if (s.slug != null) {
      const key = s.tour + '/' + s.slug
      check(
        validId(s.slug) &&
          !names.has(key) &&
          (!scenes.has(s.slug) || scenes.get(s.slug) === s) &&
          !plans.has(s.slug),
        'slug ' + key,
      )
      names.set(key, s)
    }
  }
  for (const t of tours.values())
    check(!t.voice || path(t.voice), 'voz ' + t.id)
  for (const t of tours.values())
    check(name(t.name) && scenes.get(t.start)?.tour === t.id, 'inicio ' + t.id)
  for (const m of plans.values()) {
    check(
      name(m.name) &&
        Number.isFinite(m.width) &&
        Number.isFinite(m.height) &&
        m.width > 0 &&
        m.height > 0 &&
        m.pins.length &&
        (p.preview || path(m.image)),
      m.id,
    )
    for (const [id, x, y] of m.pins) {
      check(
        !pins.has(id) &&
          scenes.get(id)?.tour === m.tour &&
          [x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
        'pin ' + id,
      )
      pins.set(id, m)
    }
  }
  const isLift = p.floors.some((f) => f.lift)
  const stops = new Set()
  for (const f of p.floors) {
    check(
      scenes.get(f.hall)?.tour === p.base &&
        (!isLift || angle(f.lift)) &&
        name(f.name) &&
        name(f.code) &&
        !stops.has(f.code),
      'piso ' + f.hall,
    )
    stops.add(f.code)
  }
  check(!isLift || floors.size >= 2, 'faltan paradas')
  const landings = new Map()
  for (const f of p.floors) {
    const id = f.landing ?? f.hall
    check(
      !landings.has(id) &&
        scenes.get(id)?.tour === p.base &&
        (id === f.hall || (isLift && !floors.has(id))),
      'rellano ' + id,
    )
    landings.set(id, f)
    for(const zone of f.corridors||[]){
      check(!landings.has(zone)&&!floors.has(zone)&&scenes.get(zone)?.tour===p.base,'pasillo '+zone)
      landings.set(zone,f)
    }
  }
  const entries = index(p.doors, 'entry')
  for (const d of p.doors) {
    check(
      landings.has(d.hall) &&
        scenes.has(d.entry) &&
        scenes.get(d.entry).tour !== p.base &&
        name(d.plate) &&
        name(d.name) &&
        angle(d.out) &&
        angle(d.inside) &&
        d.span > 0 &&
        d.span < 1 &&
        ['open', 'wood', 'glass'].includes(d.material),
      'puerta ' + d.entry,
    )
  }
  const graphs = [false, true].map((empty) => {
    const graph = new Map()
    for (const s of scenes.values()) {
      check(
        tours.has(s.tour) &&
          angle(s.view) &&
          name(s.name) &&
          (!p.plans.some((m) => m.tour === s.tour) || pins.has(s.id)),
        s.id,
      )
      check(
        s.verticalFov == null ||
          (Number.isFinite(s.verticalFov) &&
            s.verticalFov > 0 &&
            s.verticalFov < 180),
        'campo visual ' + s.id,
      )
      check(s.axis == null || angle([s.axis, 0]), 'eje ' + s.id)
      check(!s.sample || validId(s.sample), 'muestra ' + s.id)
      const m = (empty && s.alternate) || s.media
      if (m || !p.preview) {
        check(
          path(m?.faces) &&
            m.faces.includes('{face}') &&
            Number.isInteger(m.side) &&
            m.side > 0,
          'caras ' + s.id,
        )
        if (m.zone) {
          const z = p.zones?.[m.zone]
          check(
            validId(m.zone) &&
              m.side === 2600 &&
              path(z?.path) &&
              /^[0-9a-z]{216}$/.test(z.codes),
            'paquetes ' + s.id,
          )
        }
      }
      const links = ((empty && s.alternate?.links) || s.links).map((l) => ({
        ...l,
        kind: l.kind || 'walk',
      }))
      check(
        links.every(
          (l) =>
            scenes.get(l.to)?.tour === s.tour &&
            (l.marker == null || angle(l.marker)) &&
            !['plate', 'exit', 'lift', 'direct'].includes(l.kind),
        ),
        'paso ' + s.id,
      )
      const floor = floors.get(s.id)
      if (floor?.lift)
        for (const f of p.floors)
          if (f !== floor)
            links.push({ to: f.hall, kind: 'lift', at: floor.lift })
      for (const d of p.doors) {
        if (s.id === d.hall)
          links.push({ to: d.entry, kind: 'plate', at: d.out, door: d })
        if (s.id === d.entry)
          links.push({ to: d.hall, kind: 'exit', at: d.inside, door: d })
      }
      for (const l of links)
        check(
          l.to !== s.id && scenes.has(l.to) && angle(l.at),
          'enlace ' + s.id + ' → ' + l.to,
        )
      graph.set(s.id, index(links, 'to'))
      check(!s.prefer || graph.get(s.id).has(s.prefer), 'preferencia ' + s.id)
    }
    for (const [id, floor] of landings)
      check(
        id === floor.hall || graph.get(id).has(floor.hall) || (floor.corridors?.includes(id) && graph.get(id).has(floor.approach) && graph.get(floor.approach).has(floor.hall)),
        'falta conexión con cabina ' + id,
      )
    for (const [id, links] of graph)
      for (const l of links.values()) {
        const back = graph.get(l.to).get(id),
          a = scenes.get(id),
          b = scenes.get(l.to)
        check(back, 'regreso ' + l.to + ' → ' + id)
        l.delta = norm(
          a.axis != null && b.axis != null
            ? b.axis - a.axis
            : back.at[0] - l.at[0] + (l.kind === 'lift' ? 0 : 180),
        )
      }
    const seen = new Set([tours.get(p.base).start])
    for (const id of seen)
      for (const next of graph.get(id).keys()) seen.add(next)
    for (const id of scenes.keys()) check(seen.has(id), 'aislada ' + id)
    return graph
  })
  const edges = (id, empty = false) => graphs[+empty].get(id)
  function shift(from, to, empty) {
    const seen = new Map([[from, 0]])
    for (const [id, yaw] of seen) {
      if (id === to) return yaw
      for (const l of edges(id, empty).values())
        if (!seen.has(l.to)) seen.set(l.to, norm(yaw + l.delta))
    }
    throw Error('Salto sin conexión')
  }
  function landing(id) {
    const f = landings.get(id) || floors.get(id),
      doors = p.doors.filter((d) => d.hall === id)
    if (scenes.get(id).arrival) return scenes.get(id).arrival[0]
    const first =
      doors[0]?.out[0] ?? (f.lift ? f.lift[0] + 180 : scenes.get(id).view[0])
    return norm(
      first + (doors.length === 2 ? norm(doors[1].out[0] - first) / 2 : 0),
    )
  }
  function resolve(url) {
    const q = url.searchParams
    const route = url.pathname.match(/^\/recorridos\/([\w-]+)\/?$/)
    if (route) check(tours.has(route[1]), 'recorrido ' + route[1])
    if(!route&&q.has('tourId')) check(fichas.has(q.get('tourId')),'recorrido desconocido')
    if(!route&&!q.has('tourId')&&q.has('tour')) check(tours.has(q.get('tour')),'recorrido desconocido')
    const t =
      tours.get(route?.[1]) ||
      fichas.get(q.get('tourId')) ||
      tours.get(q.get('tour')) ||
      tours.get(p.base)
    const hash = url.hash.slice(1),
      map = plans.get(hash)
    const scene =
      names.get(t.id + '/' + hash) ||
      scenes.get(scenes.get(hash)?.tour === t.id ? hash : t.start)
    return {
      scene,
      empty:
        !!(scene.alternate || scene.shared) &&
        q.get('version') === 'entregable',
      plan: map?.tour === t.id ? map : null,
    }
  }
  return {
    p,
    scenes,
    tours,
    floors,
    landings,
    plans,
    pins,
    entries,
    isLift,
    edges,
    shift,
    landing,
    resolve,
  }
}
