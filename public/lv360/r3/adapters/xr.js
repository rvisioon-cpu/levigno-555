import { type, horizontal, box } from '../core/metal.js'
import * as T from '../vendor/three.js'
import { canvasMesh } from '../core/canvas.js'
import { createMenu } from './isla.js'
import { vector } from '../core/engine.js'
import { dispose } from '../core/media.js'
export function xr(e, $) {
  const { model, renderer, world, room, center, theme, events } = e
  const button = $('vr')
  let active = false
  button.hidden=true
  const checkXR=async()=>{
    try{button.hidden=!(isSecureContext && await navigator.xr?.isSessionSupported?.('immersive-vr'))}
    catch{button.hidden=true}
  }
  checkXR()
  window.addEventListener('focus',checkXR)
  navigator.xr?.addEventListener('devicechange',checkXR)
  button.onclick = async () => {
    if (active || e.busy || !e.scene) return
    if (!navigator.xr || !isSecureContext) {
      e.notice('VR requiere un navegador compatible con WebXR en un visor.')
      return
    }
    active = true
    e.notice('')
    e.sound.play()
    let session
    try {
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'hand-tracking'],
      })
      renderer.xr.setReferenceSpaceType('local')
      await renderer.xr.setSession(session)
      start(session)
    } catch (error) {
      active = false
      e.notice('No se pudo iniciar VR · ' + error.name)
      if (session) await session.end().catch(() => {})
    }
  }
  function start(session) {
    const menu = createMenu(T, world, e.reduced, theme)
    const labels = new T.Group()
    room.add(labels)
    const reticle = new T.Mesh(
      new T.RingGeometry(0.009, 0.016, 32),
      new T.MeshBasicMaterial({
        color: theme.accent,
        depthTest: false,
        transparent: true,
        side: T.DoubleSide,
      }),
    )
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineBasicMaterial({
        color: theme.paper,
        transparent: true,
        opacity: 0.65,
        depthTest: false,
      }),
    )
    reticle.renderOrder = 55
    line.renderOrder = 54
    line.frustumCulled = false
    world.add(reticle, line)
    const ray = new T.Raycaster(),
      q = new T.Quaternion(),
      origin = new T.Vector3(),
      dir = new T.Vector3()
    let fromLift = false,
      currentHead,
      lastTime = 0,
      first = e.heading(),
      focus,
      held,
      dwellTime,
      captured,
      blockGaze = true
    function options() {
      const { scene, empty } = e
      return {
        key: scene.id,
        owner: scene.tour,
        empty,
        plans: e.plans(),
        audible: e.sound.audible,
        floors:
          scene.tour === model.p.base && model.isLift
            ? model.p.floors.map((f) => ({
                ...f,
                id: f.hall,
                active: [f.hall, f.landing,...(f.corridors||[])].includes(scene.id),
                caption:
                  model.p.doors
                    .filter((d) => [f.hall,...(f.corridors||[])].includes(d.hall))
                    .map((d) => d.plate)
                    .join(' · ') || f.name,
              }))
            : null,
        swap: scene.alternate ? e.swap : null,
        selectFloor: (id) => {
          menu.close()
          e.selectFloor(id, !fromLift)
          fromLift = false
        },
        back: model.pins.has(scene.id) ? () => {
          const passage=model.pins.get(scene.id).passage
          menu.close()
          e.go(passage,model.entries.has(scene.id)?'walk':'return')
        } : null,
        jump: (id) => {
          menu.close()
          e.go(id, 'map')
        },
        audio: e.sound.toggle,
        exit: () => session.end(),
      }
    }
    function toggle() {
      if (!currentHead || e.busy || menu.dragSource) return
      fromLift = false
      if (menu.mesh) menu.close()
      else menu.show(currentHead, options(), lastTime)
    }
    function floors() {
      if (!menu.mesh) toggle()
      fromLift = true
    }
    function refresh() {
      if (menu.mesh) menu.refresh(options())
    }
    function rebuild() {
      for (const item of [...labels.children]) dispose(item)
      for (const a of e.actions()) {
        const c = document.createElement('canvas'),
          plate = a.kind === 'plate',
          wide = plate || ['lift', 'exit'].includes(a.kind)
        c.width = wide ? 640 : 256
        c.height = 256
        const g = c.getContext('2d')
        if (plate) {
          box(
            g,
            4,
            4,
            632,
            248,
            20,
            horizontal(
              g,
              640,
              '#181714',
              theme.panel,
              theme.metal,
              theme.panel,
              '#181714',
            ),
            theme.paper,
            6,
          )
          box(g, 16, 16, 608, 224, 13, '#100d0b44', theme.accent, 2)
          type(
            g,
            a.door.plate,
            320,
            101,
            '500 118px ' + theme.font,
            theme.paper,
            560,
          )
          type(
            g,
            'LIVIGNO 555',
            320,
            196,
            '600 30px '+theme.font,
            theme.paper,
            560,
            3,
          )
        } else if (wide) {
          box(g, 8, 8, c.width - 16, 240, 38, theme.panel, theme.paper, 6)
          type(
            g,
            a.kind === 'lift' ? 'Ascensor' : 'Salir',
            320,
            128,
            '500 75px system-ui',
            theme.paper,
            576,
          )
        } else {
          box(g, 8, 8, 240, 240, 120, theme.panel+'55', theme.accent, 4)
          box(g, 27, 27, 202, 202, 101, theme.panel, theme.paper, 5)
          g.lineWidth = 12
          g.strokeStyle = theme.paper
          g.lineJoin = 'round'
          g.lineCap = 'round'
          g.beginPath()
          g.moveTo(80, 149)
          g.lineTo(128, 101)
          g.lineTo(176, 149)
          if (a.kind === 'flight') {
            g.moveTo(128, 101)
            g.lineTo(128, 191)
          }
          g.stroke()
        }
        const w = plate ? Math.max(0.48, a.door.span * 3.6) : wide ? 0.75 : 0.31
        const mesh = canvasMesh(T, c, w, (w * c.height) / c.width)
        mesh.position.copy(vector(a.at, 2.4))
        mesh.lookAt(0, 0, 0)
        mesh.renderOrder = 12
        mesh.name = a.name
        mesh.userData = { action: a.run, to: a.to }
        labels.add(mesh)
      }
      labels.visible = true
      blockGaze = true
      refresh()
    }
    function busy() {
      labels.visible = false
      menu.release()
      if (menu.mesh && e.travel) menu.close()
    }
    const hooks = {
      ready: rebuild,
      error: rebuild,
      busy,
      sound: refresh,
      floors,
    }
    for (const [name, fn] of Object.entries(hooks))
      events.addEventListener(name, fn)
    function aim(pose) {
      origin.copy(pose.transform.position)
      dir.set(0, 0, -1).applyQuaternion(q.copy(pose.transform.orientation))
      ray.set(origin, dir)
      if (e.travel?.board.material.opacity >= 0.95)
        return ray.intersectObject(e.travel.board, false)[0]
      if (e.busy) return
      if (menu.mesh) {
        const hit = ray.intersectObject(menu.mesh, false)[0]
        if (menu.onPanel(hit)) return hit
      }
      return ray.intersectObjects(labels.children, false)[0]
    }
    function hitFor(event) {
      const pose = event.frame.getPose(
        event.inputSource.targetRaySpace,
        renderer.xr.getReferenceSpace(),
      )
      return pose && aim(pose)
    }
    const ignore = (s) => handRaised && s.hand && s.handedness === 'left'
    session.addEventListener('selectstart', (ev) => {
      const src = ev.inputSource
      captured = null
      if (
        !ignore(src) &&
        menu.mesh &&
        !e.busy &&
        menu.grab(src, hitFor(ev), lastTime)
      )
        captured = src
    })
    session.addEventListener('selectend', (ev) => {
      if (menu.dragSource === ev.inputSource) menu.release()
    })
    session.addEventListener('inputsourceschange', (ev) => {
      if (Array.from(ev.removed).includes(menu.dragSource)) menu.release()
    })
    session.addEventListener('visibilitychange', () => menu.release())
    session.addEventListener('squeeze', toggle)
    session.addEventListener('select', (ev) => {
      if (
        captured === ev.inputSource ||
        menu.dragSource ||
        ignore(ev.inputSource)
      )
        return
      const hit = hitFor(ev)
      if (hit) hit.object.userData.action(hit)
      else if (!menu.mesh && !ev.inputSource.hand) toggle()
    })
    session.addEventListener(
      'end',
      () => {
        const yaw = e.heading()
        for (const [name, fn] of Object.entries(hooks))
          events.removeEventListener(name, fn)
        menu.close()
        dispose(labels)
        dispose(reticle)
        dispose(line)
        e.xr = false
        e.xrFrame = null
        active = false
        center.position.set(0, 0, 0)
        e.look = yaw - T.MathUtils.radToDeg(room.rotation.y)
        e.resize()
      },
      { once: true },
    )
    let palmSince = null,
      lastPalmAt = -Infinity,
      palmUsed = false,
      handRaised = false
    const wrist = new T.Vector3(),
      indexBase = new T.Vector3(),
      middleTip = new T.Vector3(),
      indexTip = new T.Vector3()
    const towardHead = new T.Vector3(),
      normal = new T.Vector3(),
      orientation = new T.Quaternion(),
      gaze = new T.Vector3()
    function joint(frame, hand, space, name, out) {
      const jointSpace = hand.get(name)
      const pose = jointSpace && frame.getJointPose(jointSpace, space)
      if (!pose) return false
      out.copy(pose.transform.position)
      if (name === 'wrist')
        normal
          .set(0, -1, 0)
          .applyQuaternion(orientation.copy(pose.transform.orientation))
      return true
    }
    function observePalm(time, frame, space, head) {
      const left = Array.from(session.inputSources).find(
        (source) => source.handedness === 'left' && source.hand,
      )
      const hand = left?.hand
      handRaised = false
      if (
        hand &&
        frame.getJointPose &&
        joint(frame, hand, space, 'wrist', wrist) &&
        joint(frame, hand, space, 'index-finger-phalanx-proximal', indexBase) &&
        joint(frame, hand, space, 'middle-finger-tip', middleTip) &&
        joint(frame, hand, space, 'index-finger-tip', indexTip)
      ) {
        towardHead.copy(head.transform.position).sub(wrist)
        const distance = towardHead.length(),
          knuckle = indexBase.distanceTo(wrist)
        towardHead.normalize()
        gaze
          .set(0, 0, -1)
          .applyQuaternion(orientation.copy(head.transform.orientation))
        handRaised =
          distance > 0.18 &&
          distance < 0.9 &&
          gaze.dot(towardHead) < -0.6 &&
          normal.dot(towardHead) > (palmUsed ? 0.18 : 0.4) &&
          indexTip.distanceTo(wrist) > 1.24 * knuckle &&
          middleTip.distanceTo(wrist) > 1.28 * knuckle
      }
      if (!handRaised) {
        palmSince = null
        if (time - lastPalmAt > 280) palmUsed = false
        return
      }
      lastPalmAt = time
      if (palmUsed || e.busy || menu.dragSource) return
      palmSince ??= time
      if (time - palmSince >= 260) {
        palmUsed = true
        toggle()
      }
    }
    e.xr = true
    rebuild()
    e.xrFrame = (time, frame) => {
      const space = renderer.xr.getReferenceSpace(),
        head = frame.getViewerPose(space)
      if (!head) return false
      lastTime = time
      currentHead = head
      e.head.copy(head.transform.orientation)
      center.position.copy(head.transform.position)
      if (first != null) {
        room.rotation.y += T.MathUtils.degToRad(first - e.heading())
        first = null
      }
      observePalm(time, frame, space, head)
      menu.update(time)
      world.updateMatrixWorld(true)
      let hit,
        tracked = false,
        best = -1,
        selected
      if (menu.dragSource) {
        const pose = frame.getPose(menu.dragSource.targetRaySpace, space)
        if (pose) {
          aim(pose)
          menu.move(ray.ray, head, time)
          hit = ray.intersectObject(menu.mesh, false)[0]
          tracked = true
        } else menu.release()
      } else {
        for (const src of session.inputSources) {
          if (ignore(src)) continue
          const pose = frame.getPose(src.targetRaySpace, space)
          if (!pose) continue
          const h = aim(pose),
            pointer = src.targetRayMode !== 'gaze'
          const score =
            (h?.object === menu.mesh && menu.mesh ? 6 : h ? 2 : 0) +
            Number(pointer)
          if (score > best) {
            best = score
            tracked = pointer
            selected = pose
          }
        }
        hit = aim(selected || head)
      }
      const obj = hit?.object
      if (focus !== obj) {
        focus?.userData.hoverPoint?.(null)
        if (focus?.parent === labels) focus.scale.setScalar(1)
        focus = obj
        if (focus?.parent === labels) focus.scale.setScalar(1.12)
      }
      obj?.userData.hoverPoint?.(hit)
      const onMenu = menu.mesh && obj === menu.mesh
      reticle.visible = !onMenu && (!e.busy || !!hit)
      reticle.position
        .copy(origin)
        .addScaledVector(dir, hit ? hit.distance - 0.018 : 2)
      reticle.quaternion.copy(e.head)
      line.visible = tracked && (!e.busy || !!hit)
      if (line.visible) line.geometry.setFromPoints([origin, reticle.position])
      const target = onMenu ? menu.at(hit) : obj
      if (
        tracked ||
        !target ||
        target.drag ||
        target.glyph === 'exit' ||
        handRaised ||
        e.busy
      ) {
        held = null
        blockGaze = false
      } else if (held !== target) {
        held = target
        dwellTime = blockGaze ? Infinity : time
        blockGaze = false
      } else if (time - dwellTime > 1500) {
        dwellTime = Infinity
        obj.userData.action(hit)
      }
      return true
    }
  }
}
