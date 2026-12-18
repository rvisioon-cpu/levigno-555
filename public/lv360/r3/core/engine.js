import * as T from '../vendor/three.js'
import { norm } from './model.js'
import { panoramaTransition } from './fade.js'
import { loader, dispose } from './media.js'
import { cabin } from './cabin.js'
import { sound } from './audio.js'
import { planImage } from './plans.js'
const rad = T.MathUtils.degToRad,
  deg = T.MathUtils.radToDeg
export const vector = ([yaw, pitch], r = 1) =>
  new T.Vector3().setFromSphericalCoords(r, rad(90 - pitch), rad(180 - yaw))
export function engine(model, theme, canvas, audioButton, notice) {
  const world = new T.Scene(),
    center = new T.Group(),
    room = new T.Group()
  world.add(center)
  center.add(room)
  const camera = new T.PerspectiveCamera(74, 1, 0.03, 100)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  })
  renderer.xr.enabled = true
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const softness = { value: 0 },
    fade = panoramaTransition(center, dispose, reduced, softness)
  const callbacks = [],
    head = new T.Quaternion()
  const media = loader(
    model,
    renderer,
    softness,
    () => new Promise((ok) => callbacks.push(ok)),
  )
  const events = new EventTarget(),
    emit = (type) => events.dispatchEvent(new Event(type))
  const log = []
  const e = {
    model,
    theme,
    renderer,
    camera,
    world,
    center,
    room,
    reduced,
    media,
    head,
    events,
    log,
    notice,
    softness,
    busy: false,
    empty: false,
    scene: null,
    cube: null,
    travel: null,
    xr: false,
    look: 0,
    pitch: 0,
    zoom: 1,
    go,
    swap: () => go(e.scene.id, 'swap'),
    actions,
    selectFloor,
    resize,
    frame,
    heading,
    plans: () => model.p.plans.filter((m) => m.tour === e.scene.tour),
  }
  for (const m of model.p.plans) m.src = planImage(model.p, m)
  e.sound = sound(model.p, audioButton, () => emit('sound'))
  function heading() {
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(head)
    return norm(deg(room.rotation.y + Math.atan2(forward.x, -forward.z)))
  }
  function resize() {
    if (e.xr) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    const v = e.scene?.verticalFov
    const paired = e.scene?.liftDoors && model.floors.has(e.scene.id) && !model.floors.get(e.scene.id).units
    const fov = e.fitDoors
      ? 128
      : v
        ? deg(2 * Math.atan(Math.tan(rad(v / 2)) * camera.aspect))
        : 90
    camera.fov = T.MathUtils.clamp(
      deg(
        2 *
          Math.atan(
            Math.tan(rad(T.MathUtils.clamp(fov, paired ? 89 : 77, 133) / 2)) / camera.aspect,
          ),
      ) * e.zoom,
      32,
      paired ? 124 : 110,
    )
    e.baseFov = camera.fov
    camera.updateProjectionMatrix()
  }
  function actions() {
    const result = []
    for (const l of model.edges(e.scene.id, e.empty).values()) {
      // Los viajes son enlaces entre pisos. Las puertas visibles dependen de la toma.
      if (l.kind === 'lift') continue
      const name = l.kind === 'exit' ? 'Salir al rellano'
        : l.kind === 'plate' ? 'Entrar a ' + l.door.name
        : model.scenes.get(l.to).name
      result.push({ ...l, at: l.marker ?? l.at, name, run: () => go(l.to) })
    }
    const fallback = model.floors.get(e.scene.id)?.lift || e.scene.call
    const doors = e.scene.liftDoors ?? (fallback ? [fallback] : [])
    doors.forEach((at, i) => {
      const side = doors.length === 1 ? '' : i === 0 ? 'izquierdo' : 'derecho'
      result.push({
        kind: 'lift', at, side, to: 'call-' + e.scene.id + '-' + i,
        name: side ? 'Ascensor ' + side + ' · Elegir piso' : 'Elegir piso',
        run: () => emit('floors'),
      })
    })
    return result
  }
  async function selectFloor(to, shortcut = true) {
    if (e.scene.tour !== model.p.base || !model.floors.has(to) || !model.isLift)
      return
    const stop = model.floors.get(to)
    const origin =
      model.landings.get(e.scene.id) || model.floors.get(e.scene.id)
    if (!origin) return go(stop.landing ?? to, 'direct')
    if (origin === stop || e.busy) return
    if(origin.corridors?.includes(e.scene.id)){
      if(!e.scene.call && origin.approach && !(await go(origin.approach)))return false
      return go(to,'ride')
    }
    if (e.scene.id !== origin.hall && !(await go(origin.hall))) return false
    return go(to, shortcut ? 'shortcut' : 'lift')
  }
  function frame(time, xrFrame) {
    if (e.xr) {
      if (!xrFrame || !e.xrFrame?.(time, xrFrame)) return
    } else {
      camera.rotation.set(rad(e.pitch), -rad(e.look), 0, 'YXZ')
      head.copy(camera.quaternion)
      camera.position.set(0, 0, 0)
      center.position.set(0, 0, 0)
    }
    for (const resolve of callbacks.splice(0)) resolve()
    fade.update(time, head)
    if (e.travel) {
      const t = e.travel.tick(performance.now(), !!e.travel.mount)
      if (t.closed && e.travel.mount && !e.travel.mounted) {
        e.travel.mount()
        e.travel.mounted = true
      }
      if (t.done) {
        const travel = e.travel
        travel.remove()
        e.travel = null
        travel.finish()
        if (t.queued) selectFloor(t.queued)
      }
    }
    if (!e.xr) e.webFrame?.()
    renderer.render(world, camera)
  }
  async function go(id, mode = 'walk', startEmpty = false) {
    const old = e.scene,
      s = model.scenes.get(id),
      from = old?.id,
      swap = mode === 'swap'
    if (
      e.busy ||
      !s ||
      (swap && (!s.alternate || id !== from)) ||
      (!swap && id === from)
    )
      return
    const boarding=mode==='ride'&&model.landings.get(from)
    if(mode==='ride'&&(!old?.call||!boarding||!model.floors.has(id)||boarding.hall===id))return false
    const edge = boarding ? {kind:'lift',at:old.call} : old && model.edges(from, e.empty).get(id)
    if (old && !swap && !edge && mode !== 'map' && mode !== 'direct' && !(mode==='return' && model.pins.get(from)?.passage===id)) return
    if (mode === 'map' && old.tour !== s.tour) return
    const lift = edge?.kind === 'lift' && mode!=='map',
      direct = mode === 'direct'
    if (
      direct &&
      (!model.isLift ||
        !model.landings.has(id) ||
        old.tour !== model.p.base ||
        model.floors.has(from) ||
        model.landings.has(from))
    )
      return
    const empty =
      !!(s.alternate || s.shared) &&
      (old ? (swap ? !e.empty : e.empty) : startEmpty)
    e.busy = true
    notice('')
    e.actionMode = swap ? 'swap' : lift ? 'lift' : edge?.door ? 'door' : mode
    emit('busy')
    const begun = performance.now(),
      before = e.cube
    const bearing =
      mode === 'shortcut'
        ? rad(heading()) - room.rotation.y
        : edge
          ? rad(edge.at[0]) - room.rotation.y
          : 0
    const direction =
      edge && !lift && !swap
        ? new T.Vector3(Math.sin(bearing), 0, -Math.cos(bearing))
        : null
    if (lift) {
      e.travel = cabin(e, boarding?.hall||from, id, e.xr ? bearing : rad(e.look))
      emit('boarding')
    }
    if (edge?.door && edge.door.material !== 'open') e.sound.fx('door')
    const timeout = setTimeout(() => {
      if (!e.xr && !lift) notice('Preparando vista…')
    }, 550)
    let next
    try {
      next = await media.load(s, empty && !s.shared)
    } catch (error) {
      clearTimeout(timeout)
      if (e.travel) resize()
      e.travel?.remove()
      e.travel = null
      e.busy = false
      e.retry = () => go(id, mode, startEmpty)
      notice(error.message)
      emit('error')
      return false
    }
    clearTimeout(timeout)
    notice('')
    const ready = performance.now()
    function mount() {
      if (lift) dispose(before)
      room.add(next)
      e.cube = next
      if (!old) {
        room.rotation.y = rad(s.view[0])
        e.pitch = s.view[1]
      } else if ((mode==='map'||mode==='return') && s.mapView && !e.xr) {
        const exit=mode==='return' && model.p.doors.find(d=>d.hall===s.id&&model.scenes.get(d.entry).tour===old.tour)
        room.rotation.y += rad(norm((exit?exit.out[0]:s.mapView[0]) - heading()))
        e.pitch = s.mapView[1]
        e.zoom = 1
      } else if ((lift||direct) && s.arrival && !e.xr) {
        room.rotation.y+=rad(norm(s.arrival[0]-heading()))
        e.pitch=s.arrival[1]
        e.zoom=1
      } else if (edge?.door && !e.xr) {
        room.rotation.y+=rad(norm((edge.kind==='exit'?edge.door.out[0]:s.view[0])-heading()))
        e.pitch=s.view[1]
        e.zoom=1
      } else if (boarding && e.xr) {
        room.rotation.y+=rad(norm(model.floors.get(id).lift[0]-old.call[0]))
      } else if (direct) {
        room.rotation.y += rad(norm(model.landing(id) - heading()))
        e.pitch = 0
      } else if (mode === 'shortcut') {
        room.rotation.y = rad(model.floors.get(id).lift[0]) - bearing
        e.pitch = 0
      } else if (!swap) {
        room.rotation.y += rad(model.shift(from, id, e.empty))
        if (old.axis != null && s.axis != null && old.aerial !== s.aerial)
          e.pitch = s.view[1]
      }
      e.scene = s
      if(old && old.tour!==s.tour)e.sound.assignVoice(model.tours.get(s.tour).voice)
      e.empty = empty
      if (!swap) {
        e.fitDoors =
          direct && model.p.doors.filter((d) => d.hall === id).length > 1
        if (direct) e.zoom = 1
        resize()
      }
      emit('mount')
    }
    return new Promise((resolve) => {
      const finish = () => {
        e.busy = false
        log.push({
          id,
          from,
          mode: edge?.kind || mode,
          empty,
          load: ready - begun,
          animation: performance.now() - ready,
          total: performance.now() - begun,
        })
        if (log.length > 500) log.shift()
        emit('ready')
        media.hint(s, empty, from)
        resolve(true)
      }
      if (lift) {
        Object.assign(e.travel, { mount, finish })
        return
      }
      fade.begin(
        before,
        room,
        finish,
        direction,
        swap ? next : null,
        direct,
        Boolean(edge?.door),
      )
      mount()
    })
  }
  resize()
  renderer.setAnimationLoop(frame)
  return e
}
