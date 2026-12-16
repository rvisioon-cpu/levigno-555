import { keycap, floorCells } from '../core/metal.js'
import { canvasMesh } from '../core/canvas.js'
export function panel(
  ctx,
  x,
  y,
  width,
  height,
  radius,
  fill,
  stroke,
  weight = 2,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.lineWidth = weight
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
}

// Isla · el panel vive en el espacio de la sesión y no en la cámara ni en la mano.
export function createMenu(T, world, reducedMotion, theme) {
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')
  const width = 512,
    pixels = 2
  const position = new T.Vector3(),
    forward = new T.Vector3(),
    headRotation = new T.Quaternion()
  const destination = new T.Vector3(),
    offset = new T.Vector3()
  const grip = { x: 12, y: 8, w: 98, h: 68, drag: true, glyph: 'grip' }
  let mesh,
    height,
    buttons = [],
    highlight = null,
    opened = null,
    drag = null
  let plan,
    physicalWidth,
    bitmap = null,
    src = '',
    level = 0,
    owner,
    key,
    options,
    layout
  const glyphs = {
    a: 'M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M3 17v-5a2 2 0 1 1 4 0v2h10v-2a2 2 0 0 1 4 0v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm3 2v2m12-2v2',
    e: 'M3 20V4h18v16H3zm0 0 5-5h8l5 5M8 15V9h8v6M3 4l5 5m8 0 5-5',
    sound: 'M3 9h4l5-4v14l-5-4H3zm13 0q3 3 0 6m3-9q5 6 0 12',
    muted: 'M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5',
    exit: 'M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M9 12h12m-5-5 5 5-5 5',
    close: 'M6 6l12 12M18 6 6 18',
    grip: 'M4 10h16M4 14h16',
    building:
      'M3 21h18M6 21V3h12v18M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1M11 21v-3h2v3',
  }
  const paths = Object.fromEntries(
    Object.entries(glyphs).map(([k, d]) => [k, new Path2D(d)]),
  )
  // El cursor vive sobre la misma superficie que recibe la selección en ambos ojos.
  const switchCanvas = document.createElement('canvas'),
    cursorCanvas = document.createElement('canvas')
  switchCanvas.width = 512
  switchCanvas.height = 160
  cursorCanvas.width = cursorCanvas.height = 96
  const dotCtx = cursorCanvas.getContext('2d')
  for (const [radius, color] of [
    [45, '#0e2d34'],
    [37, '#fffdf8'],
    [26, '#183740'],
    [19, theme.accent],
  ]) {
    dotCtx.beginPath()
    dotCtx.arc(48, 48, radius, 0, Math.PI * 2)
    dotCtx.fillStyle = color
    dotCtx.fill()
  }
  let cursor,
    toggle,
    pressed = null
  function attach(bitmap, name, order) {
    const part = canvasMesh(T, bitmap, 1, 1)
    part.name = name
    part.renderOrder = order
    part.raycast = () => {}
    part.material.map.anisotropy = 4
    mesh.add(part)
    return part
  }
  function clearParts() {
    for (const part of [cursor, toggle]) {
      part.geometry.dispose()
      part.material.map.dispose()
      part.material.dispose()
    }
    cursor = toggle = pressed = null
  }
  function paintSwitch(b) {
    const c = switchCanvas.getContext('2d'),
      hot = highlight === b
    const ink = hot ? theme.ink : theme.paper,
      accent = hot ? theme.ink : theme.accent
    c.setTransform(2, 0, 0, 2, 0, 0)
    c.clearRect(0, 0, 256, 80)
    const g = c.createLinearGradient(0, 4, 0, 76)
    g.addColorStop(0, hot ? theme.accent : theme.metal)
    g.addColorStop(1, hot ? theme.accent : theme.panel)
    panel(c, 4, 4, 248, 72, 36, g, hot ? '#fff3cb' : '#fff2d5bc', 1.7)
    panel(c, 8, 8, 240, 64, 32, 'transparent', '#ffffff23', 1)
    c.save()
    c.lineJoin = c.lineCap = 'round'
    c.translate(25, 21)
    c.scale(1.54, 1.54)
    c.lineWidth = 1.75
    c.strokeStyle = accent
    c.stroke(paths[options.empty ? 'a' : 'e'])
    c.restore()
    c.fillStyle = ink
    c.font = '600 21px '+theme.font
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillText(options.empty ? 'Ver amoblado' : 'Ver entregable', 150, 40, 164)
    toggle.material.map.needsUpdate = true
  }
  function switchSize(k) {
    const unit = physicalWidth / width
    toggle.scale.set(256 * unit * k, 80 * unit * k, 1)
  }
  function onPanel(hit) {
    if (!mesh || hit?.object !== mesh || !hit.uv) return false
    const x = hit.uv.x * width,
      y = (1 - hit.uv.y) * height
    return (
      !!at(hit) ||
      (!!(plan || options.floors) &&
        x >= 5 &&
        x <= 507 &&
        y >= layout.y - 9 &&
        y <= layout.y + layout.h + 9)
    )
  }
  function pointAt(hit) {
    if (!mesh) return
    const active = hit?.object === mesh && !!hit.uv
    cursor.visible = active
    if (!active) {
      if (!drag && highlight) {
        highlight = null
        draw()
      }
      return
    }
    const unit = physicalWidth / width
    cursor.position.set(
      (hit.uv.x - 0.5) * physicalWidth,
      (hit.uv.y - 0.5) * height * unit,
      0.002,
    )
    const b = at(hit)
    cursor.scale.setScalar(unit * (b ? 20 : 22))
    if (!drag && highlight !== b) {
      highlight = b
      draw()
    }
  }
  function close() {
    if (!mesh) return
    clearParts()
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material.map.dispose()
    mesh.material.dispose()
    mesh = highlight = opened = drag = options = null
    buttons = []
  }
  function glass(x, y, w, h, r) {
    const g = ctx.createLinearGradient(x, y, x + w * 0.2, y + h)
    g.addColorStop(0, theme.metal)
    g.addColorStop(0.42, theme.panel)
    g.addColorStop(1, theme.panel)
    ctx.save()
    ctx.shadowColor = '#130a0366'
    ctx.shadowBlur = 15
    ctx.shadowOffsetY = 5
    panel(ctx, x, y, w, h, r, g, '#fffcf4ce', 1.8)
    ctx.restore()
    panel(ctx, x + 3, y + 3, w - 6, h - 6, r - 3, 'transparent', '#ffffff28', 1)
  }
  function dot(b) {
    const { cx, cy } = b,
      current = b.key === key,
      hover = highlight === b
    const radius = current ? 15 : hover ? 13 : 9
    ctx.save()
    ctx.translate(cx, cy)
    if (current || hover)
      panel(
        ctx,
        -radius - 5,
        -radius - 5,
        2 * radius + 10,
        2 * radius + 10,
        radius + 5,
        theme.accent + '83',
        '#ffecbd',
        1.6,
      )
    panel(
      ctx,
      -radius,
      -radius,
      2 * radius,
      2 * radius,
      radius,
      current || hover ? theme.accent : '#fffaf3',
      '#102d32ee',
      2.8,
    )
    if (current) {
      ctx.fillStyle = '#21190d'
      ctx.fill(new Path2D('M0 -9L8 7 0 4 -8 7Z'))
    }
    ctx.restore()
  }
  // Accesos desde la calle y las zonas comunes. Reutilizar las teclas del ascensor.
  function floorCap(b) {
    const r = Math.min(b.h * 0.335, b.w * 0.34)
    keycap(
      ctx,
      b.x + b.w / 2,
      b.y + b.h * 0.39,
      r,
      b.floor.code,
      theme,
      b.floor.active,
      b === highlight,
    )
    ctx.fillStyle = b === highlight ? theme.accent : theme.paper
    ctx.font = '500 16px '+theme.font
    ctx.fillText(b.floor.caption, b.x + b.w / 2, b.y + b.h * 0.88, b.w - 8)
  }
  function draw() {
    if (!mesh) return
    const c = ctx
    mesh.userData.planReady = !plan || !!bitmap?.naturalWidth
    c.setTransform(pixels, 0, 0, pixels, 0, 0)
    c.clearRect(0, 0, width, height)
    c.lineJoin = c.lineCap = 'round'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    if (plan) {
      glass(5, layout.y - 9, 502, layout.h + 18, 39)
      c.save()
      c.beginPath()
      c.roundRect(14, layout.y, 484, layout.h, 31)
      c.clip()
      if (bitmap?.naturalWidth) c.drawImage(bitmap, 14, layout.y, 484, layout.h)
      else {
        c.font = '600 20px '+theme.font
        c.fillStyle = '#fff'
        c.fillText(
          bitmap?.complete ? 'Plano no disponible' : 'Cargando plano…',
          256,
          layout.y + layout.h * 0.43,
        )
      }
      c.restore()
      panel(c, 14, layout.y, 484, layout.h, 31, '#24170514', '#fff9edb3', 2)
    } else {
      if (options.floors) {
        glass(15, layout.y - 9, 482, layout.h + 18, 39)
        c.fillStyle = theme.accent
        c.font = '600 19px '+theme.font
        c.fillText('ELIGE UN PISO', 256, 134)
        for (const x of [54, 351])
          panel(c, x, 133, 107, 1.5, 1, theme.accent + '55')
      }
      if (!options.swap) glass(122, 9, 268, 67, 33)
      c.fillStyle = '#fff5df'
      c.font = '550 21px '+theme.font
      c.fillText(theme.brand, 256, 43, 244)
    }
    if(plan){
      c.save()
      c.fillStyle=theme.accent
      c.font='650 15px '+theme.font
      c.textAlign='left'
      c.fillText(theme.brand.toUpperCase(),18,height-46,118)
      c.fillStyle=theme.paper
      c.textAlign='right'
      c.fillText(plan.name,494,height-46,116)
      c.restore()
    }
    const w = 206
    glass((width - w) / 2, height - 80, w, 70, 35)
    for (const b of buttons) {
      if (b.floor) {
        floorCap(b)
        continue
      }
      if (b.glyph === 'variant') {
        paintSwitch(b)
        continue
      }
      if (b.key) {
        if (!bitmap?.naturalWidth) continue
        dot(b)
        continue
      }
      const { x, y, w, h, glyph } = b,
        lit = b === highlight || (b === grip && drag)
      if (
        b === grip ||
        glyph === 'close' ||
        glyph === 'building' ||
        b.level != null
      )
        glass(x + 2, y + 3, w - 4, h - 6, (h - 6) / 2)
      if (b.selected || lit)
        panel(
          c,
          x + 5,
          y + 6,
          w - 10,
          h - 12,
          (h - 12) / 2,
          lit ? theme.accent : '#fffcf5',
        )
      const color = lit || b.selected ? '#211d18' : '#fffbf4'
      if (b.level != null) {
        c.font = '600 18px '+theme.font
        c.fillStyle = color
        c.fillText(options.plans[b.level].name, x + w / 2, y + h / 2, w - 8)
        continue
      }
      c.save()
      const scale = b === grip ? 1.3 : 1.51
      c.translate(x + w / 2 - 12 * scale, y + h / 2 - 12 * scale)
      c.scale(scale, scale)
      c.strokeStyle = color
      c.lineWidth = 1.8
      c.stroke(paths[glyph])
      c.restore()
    }
    mesh.material.map.needsUpdate = true
  }
  function at(hit) {
    if (!mesh || hit?.object !== mesh || !hit.uv) return null
    const x = hit.uv.x * width,
      y = (1 - hit.uv.y) * height
    let result = null,
      d = Infinity
    for (const b of buttons) {
      if (b.key) {
        if (!bitmap?.naturalWidth) continue
        const r = Math.hypot(b.cx - x, b.cy - y)
        if (r < 32 && r < d) {
          d = r
          result = b
        }
      } else if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
        return b
    }
    return result
  }
  function updateButtons(o, setLevel) {
    if (o.owner !== owner || key !== o.key || !mesh)
      level = Math.max(
        0,
        o.plans.findIndex((m) => m.pins.some(([id]) => id === o.key)),
      )
    if (setLevel != null) level = setLevel
    options = o
    key = o.key
    owner = o.owner
    plan = o.plans[level]
    const dual = o.plans.length > 1,
      y = dual ? 159 : 109,
      h = plan ? Math.round((484 * plan.height) / plan.width) : 0
    layout = o.floors ? { y: 109, h: 520 } : { y, h }
    height = plan || o.floors ? layout.y + layout.h + 111 : 176
    physicalWidth = plan && plan.width / plan.height > 1.6 ? 0.93 : 0.72
    buttons = [
      grip,
      { glyph: 'close', x: 428, y: 8, w: 68, h: 68, action: close },
    ]
    if (o.swap) {
      buttons.push({
        x: 132,
        y: 8,
        w: 248,
        h: 72,
        glyph: 'variant',
        empty: o.empty,
        action: () => {
          if (pressed !== null) return
          if (!reducedMotion) pressed = -1
          o.swap()
        },
      })
    }
    if (plan) {
      if (dual)
        for (const n of o.plans.keys())
          buttons.push({
            level: n,
            x: 12 + (n * 488) / o.plans.length,
            y: 85,
            w: 482 / o.plans.length,
            h: 52,
            selected: n === level,
            action: () => updateButtons(o, n),
          })
      for (const [id, px, py] of plan.pins) {
        buttons.push({
          key: id,
          cx: 14 + 4.84 * px,
          cy: y + (h * py) / 100,
          action: () => {
            if (id !== key) o.jump(id)
          },
        })
      }
      if (src !== plan.id) {
        src = plan.id
        const img = (bitmap = new Image())
        img.onload = () => {
          if (bitmap === img) draw()
        }
        img.onerror = () => {
          if (bitmap === img) {
            src = null
            draw()
          }
        }
        img.src = plan.src
      }
    }
    if (o.floors) {
      const cols = 3,
        rows = Math.ceil(o.floors.length / cols)
      const w = 458 / cols,
        h = 450 / rows
      floorCells(o.floors).forEach(({ f: item, col, row }) =>
        buttons.push({
          floor: item,
          x: 27 + col * w,
          y: 162 + row * h,
          w,
          h,
          action: () => {
            if (!item.active) o.selectFloor(item.id)
          },
        }),
      )
    }
    const tools = [
      { glyph: o.audible ? 'sound' : 'muted', action: o.audio },
      { glyph: 'exit', action: o.exit },
    ]
    if (o.back)
      buttons.push({
        x: 17,
        y: height - 79,
        w: 86,
        h: 68,
        glyph: 'building',
        action: o.back,
      })
    tools.forEach((b, i) =>
      buttons.push({
        ...b,
        x: 256 + (i - tools.length / 2) * 96,
        y: height - 79,
        w: 96,
        h: 68,
      }),
    )
    highlight = null
    if (!mesh || canvas.height !== height * pixels) {
      canvas.width = width * pixels
      canvas.height = height * pixels
      const physicalHeight = (physicalWidth * height) / width
      if (!mesh) {
        mesh = canvasMesh(T, canvas, physicalWidth, physicalHeight)
        mesh.name = 'Menú del recorrido'
        mesh.renderOrder = 40
        cursor = attach(cursorCanvas, 'Puntero del plano', 48)
        cursor.visible = false
        toggle = attach(switchCanvas, 'Cambiar versión', 41)
        mesh.userData.action = (hit) => {
          const b = at(hit)
          if (b && !b.drag) b.action()
        }
        mesh.userData.hoverPoint = (hit) => pointAt(hit)
        world.add(mesh)
      } else {
        mesh.geometry.dispose()
        mesh.geometry = new T.PlaneGeometry(physicalWidth, physicalHeight)
        mesh.material.map.dispose()
        mesh.material.map = new T.CanvasTexture(canvas)
        mesh.material.map.colorSpace = T.SRGBColorSpace
      }
      mesh.material.map.anisotropy = 4
    }
    toggle.visible = !!o.swap
    if (o.swap) {
      toggle.position.set(0, ((height / 2 - 44) * physicalWidth) / width, 0.001)
      switchSize(1)
    } else pressed = null
    mesh.userData.controls = buttons
    mesh.userData.area = { width, height }
    draw()
  }
  function show(head, o, time) {
    updateButtons(o)
    position.copy(head.transform.position)
    forward
      .set(0, 0, -1)
      .applyQuaternion(headRotation.copy(head.transform.orientation))
    const yaw =
      Math.atan2(forward.x, -forward.z) - (physicalWidth > 0.8 ? 0.445 : 0.41)
    mesh.position
      .copy(position)
      .add(new T.Vector3(Math.sin(yaw) * 1.38, -0.2, -Math.cos(yaw) * 1.38))
    mesh.lookAt(position)
    if (!reducedMotion) {
      mesh.material.opacity = toggle.material.opacity = 0
      opened = time
    }
  }

  function grab(source, hit, time) {
    if (drag || at(hit) !== grip) return false
    drag = {
      source,
      distance: hit.distance,
      local: mesh.worldToLocal(hit.point.clone()),
      time,
    }
    draw()
    return true
  }

  function move(ray, head, time) {
    if (!drag) return
    position.copy(head.transform.position)
    offset.copy(drag.local).applyQuaternion(mesh.quaternion)
    ray.at(drag.distance, destination).sub(offset).sub(position)
    // Keep the panel readable even when the pointing ray comes very close to the eyes.
    destination.clampLength(1.05, 2.8)
    destination.y = T.MathUtils.clamp(destination.y, -1.15, 1.15)
    destination.add(position)
    const elapsed = Math.max(0, time - drag.time)
    mesh.position.lerp(
      destination,
      reducedMotion ? 1 : 1 - Math.exp(-elapsed / 36),
    )
    mesh.lookAt(position)
    mesh.updateMatrixWorld(true)
    drag.time = time
  }

  function release() {
    if (!drag) return
    drag = null
    highlight = null
    draw()
  }

  function update(time) {
    if (!mesh) return
    if (pressed !== null) {
      if (pressed === -1) pressed = time
      const t = T.MathUtils.clamp((time - pressed) / 210, 0, 1)
      switchSize(1 - 0.065 * Math.sin(Math.PI * t) ** 2)
      if (t === 1) pressed = null
    }
    if (opened === null) return
    const progress = T.MathUtils.clamp((time - opened) / 200, 0, 1)
    mesh.material.opacity = toggle.material.opacity = 1 - (1 - progress) ** 3
    if (progress === 1) opened = null
  }

  return {
    show,
    close,
    update,
    grab,
    move,
    release,
    at,
    onPanel,
    get mesh() {
      return mesh
    },
    get dragSource() {
      return drag?.source
    },
    refresh: (options) => {
      if (mesh) updateButtons(options)
    },
  }
}
