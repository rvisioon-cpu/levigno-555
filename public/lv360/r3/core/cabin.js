import * as T from '../vendor/three.js'
import { canvasMesh } from './canvas.js'
import { dispose } from './media.js'
import {
  surface,
  horizontal,
  vertical,
  box,
  grain,
  keycap,
  type,
  floorCells,
} from './metal.js'

const wordmark = typeof Image==='undefined' ? null : new Image()
if(wordmark) wordmark.src='/lv360/r3/showrooms/livigno/livigno-logo.png'
const cache = new WeakMap()
// Texturas compartidas entre viajes. El movimiento de las hojas es geométrico.
export function finishes(t) {
  if (cache.has(t)) return cache.get(t)
  const textures = {}
  for (const side of [-1, 1]) {
    const c = surface(512, 1280)
    const stops = [
      '#211e1b',
      '#504841',
      '#958572',
      '#afa18a',
      '#8d8070',
      '#715f4d',
      '#63564b',
      '#847664',
      '#756856',
      '#443b32',
      '#37312d',
    ]
    c.fillStyle = horizontal(
      c,
      512,
      ...(side === -1 ? stops : [...stops].reverse()),
    )
    c.fillRect(0, 0, 512, 1280)
    c.fillStyle = t.metal + '4a'
    c.fillRect(0, 0, 512, 1280)
    grain(c, 512, 1280, 0.12, side + 13)
    c.fillStyle = vertical(
      c,
      1280,
      '#130c08b8',
      '#fff0c619',
      '#fff7dc0f',
      '#130d0910',
      '#221c1540',
      '#130f0bd0',
    )
    c.fillRect(0, 0, 512, 1280)
    for (const x of [0, 507]) {
      box(c, x, 0, 5, 1280, 0, '#100d0a')
      box(c, x ? 504 : 5, 0, 2, 1280, 0, '#ffefceaa')
    }
    textures[side] = c.canvas
  }
  const c = surface(512, 1280)
  c.fillStyle = horizontal(
    c,
    512,
    '#261914',
    t.wood,
    '#402922',
    t.wood,
    '#301c16',
  )
  c.fillRect(0, 0, 512, 1280)
  c.save()
  c.translate(512, 0)
  c.rotate(Math.PI / 2)
  grain(c, 1280, 512, 0.22)
  c.restore()
  for (let x = 0; x < 512; x += 16) {
    box(c, x, 0, 4, 1280, 0, '#130d08ba')
    box(c, x + 4, 0, 1, 1280, 0, '#fff0cb55')
  }
  c.fillStyle = vertical(
    c,
    1280,
    '#ffe1a54a',
    '#230f0b3a',
    '#170c0844',
    '#150e0bd4',
  )
  c.fillRect(0, 0, 512, 1280)
  textures.wood = c.canvas
  const trim = surface(128, 256)
  trim.fillStyle = horizontal(
    trim,
    128,
    '#332314',
    '#ae8558',
    '#ffebc2',
    '#94714b',
    '#47331e',
    '#d8b481',
    '#5b452e',
  )
  trim.fillRect(0, 0, 128, 256)
  textures.trim = trim.canvas
  const lamp = surface(128, 256)
  lamp.fillStyle = horizontal(
    lamp,
    128,
    '#55371f00',
    '#ffaa4230',
    '#ffdb8e66',
    '#fffbea',
    '#ffdb8e66',
    '#ffaa4230',
    '#55371f00',
  )
  lamp.fillRect(0, 0, 128, 256)
  textures.lamp = lamp.canvas
  const stone = surface(768, 768)
  stone.fillStyle = vertical(stone, 768, '#191815', '#443e37', '#27241f')
  stone.fillRect(0, 0, 768, 768)
  for (let i = 0; i < 9; i++) {
    box(stone, 96 * i, 0, 1.6, 768, 0, '#191511')
    box(stone, 0, 96 * i, 768, 1.6, 0, '#191511')
  }
  textures.stone = stone.canvas
  cache.set(t, textures)
  return textures
}
export function cabin(ctx, from, to, bearing) {
  const { model, theme, center, sound, reduced } = ctx,
    floors = model.p.floors
  const a = floors.indexOf(model.floors.get(from)),
    b = floors.indexOf(model.floors.get(to))
  const g = new T.Group()
  g.rotation.y = -bearing
  center.add(g)
  const mat = finishes(theme)
  function wall(x, y, z, w, h, paint, order = 20, turn = 0, tilt = 0) {
    const m =
      typeof paint === 'string'
        ? new T.Mesh(
            new T.PlaneGeometry(w, h),
            new T.MeshBasicMaterial({
              color: paint,
              transparent: true,
              depthWrite: false,
              depthTest: false,
            }),
          )
        : canvasMesh(T, paint, w, h)
    m.material.side = T.DoubleSide
    m.rotation.set(tilt, turn, 0)
    m.position.set(x, y, z)
    m.renderOrder = order
    g.add(m)
    return m
  }
  const side = Math.PI / 2
  for (const n of [-1, 1]) {
    wall(n * 1.46, 0, 0, 3.2, 3.2, mat.wood, 20, side)
    for (const z of [-1.32, 0, 1.33])
      wall(n * 1.45, 0, z, 0.04, 3.2, mat.trim, 21, side)
    wall(n * 1.39, -0.56, 0, 0.055, 2.86, mat.trim, 22, side, 0).rotation.z =
      side
    wall(n * 1.12, 0, -1.395, 0.81, 3.2, mat.wood, 23)
    wall(n * 0.715, 0, -1.39, 0.085, 3.2, '#1f1914', 24)
    wall(n * 0.725, 0, -1.386, 0.032, 3.2, mat.trim, 25)
    wall(n * 0.815, 0, -1.375, 0.18, 3.2, mat.lamp, 25)
    wall(n * 0.815, 0, -1.37, 0.011, 3.2, '#fff6da', 26)
    wall(n * 1.385, 0, -1.387, 0.036, 3.2, mat.trim, 24)
  }
  wall(0, 0, 1.5, 3.2, 3.2, mat.wood, 20, Math.PI)
  wall(0, -1.5, 0, 3.2, 3.2, mat.stone, 20, 0, side)
  wall(0, 1.5, 0, 3.2, 3.2, '#cbb99f', 20, 0, side)
  wall(0, 1.49, 0, 2.5, 2.56, '#fff2d8', 21, 0, side)
  wall(0, 1.46, 0, 2.35, 2.4, theme.panel, 22, 0, side)
  wall(0, 1.13, -1.393, 1.48, 0.95, mat.wood, 24)
  wall(0, 0.662, -1.38, 1.5, 0.042, '#1b1612', 25)
  wall(0, 0.692, -1.374, 1.5, 0.012, '#f5d4a2', 26)
  const leaves = [-1, 1].map((n) =>
    wall(n * 1.1, 0, -1.42, 0.716, 3.2, mat[n], 22),
  )
  const indicator = surface(840, 180),
    screen = wall(0, 0.829, -1.36, 0.95, 0.204, indicator.canvas, 27)
  screen.name = 'Indicador de piso'
  const rows = Math.ceil(floors.length / 3),
    cells = floorCells(floors),
    H = rows * 130 + 68
  const board = surface(432, H),
    keys = wall(1.093, 0, -1.35, 0.455, (0.455 * H) / 432, board.canvas, 28)
  keys.name = 'Botonera en cabina'
  const logo=surface(840,380)
  if(wordmark?.naturalWidth){
    logo.drawImage(wordmark,322,439,1357,181,48,135,744,100)
    logo.globalCompositeOperation='source-in'
    const foil=logo.createLinearGradient(0,0,840,0)
    foil.addColorStop(0,'#fff9ef')
    foil.addColorStop(.686,'#fff9ef')
    foil.addColorStop(.687,theme.accent)
    foil.addColorStop(1,theme.accent)
    logo.fillStyle=foil
    logo.fillRect(0,0,840,380)
    logo.globalCompositeOperation='source-over'
    logo.fillStyle=theme.accent
    logo.fillRect(345,279,150,5)
    logo.globalCompositeOperation='destination-over'
    logo.fillStyle='#0c2b31'
    logo.beginPath();logo.roundRect(4,34,832,312,24);logo.fill()
    logo.strokeStyle=theme.accent
    logo.lineWidth=6;logo.stroke()
    logo.globalCompositeOperation='source-over'
  }else type(logo,theme.brand,420,190,'600 88px '+theme.font,theme.paper,800)
  wall(-1.104,0.075,-1.353,0.53,0.24,logo.canvas,28)
  let queued = null,
    prev = '',
    motor = false,
    arrival = null,
    opening = false
  const start = performance.now(),
    close = reduced ? 65 : 700,
    duration = reduced ? 30 : 840 + Math.min(1900, Math.abs(a - b) * 180)
  function paint() {
    const c = board
    box(c, 0, 0, 432, H, 16, '#0f0d0b')
    box(
      c,
      5,
      5,
      422,
      H - 10,
      12,
      horizontal(c, 432, '#846343', '#f6ddb7', '#957455', '#ffe2ae'),
    )
    box(
      c,
      10,
      10,
      412,
      H - 20,
      8,
      horizontal(c, 432, '#201e1c', '#38332d', '#161513'),
    )
    type(c, theme.brand, 216, 46, '500 33px ' + theme.font, theme.paper, 355, 1)
    for (const { f, col, row } of cells)
      keycap(
        c,
        86 + 130 * col,
        123 + 130 * row,
        52,
        f.code,
        theme,
        f.hall === to || f.hall === queued,
      )
    keys.material.map.needsUpdate = true
  }
  keys.userData.action = (hit) => {
    if (keys.material.opacity < 0.95) return
    const x = hit.uv.x * 432,
      y = (1 - hit.uv.y) * H
    const item = cells.find(
      ({ row, col }) =>
        Math.hypot(x - 86 - 130 * col, y - 123 - 130 * row) < 62,
    )
    if (item) {
      const id = item.f.hall
      queued = id === queued || id === to ? null : id
      paint()
    }
  }
  keys.userData.centers = Object.fromEntries(
    cells.map(({ row, col, f }) => [
      f.hall,
      [(86 + 130 * col) / 432, 1 - (123 + 130 * row) / H],
    ]),
  )
  function indicate(i, label) {
    const c = indicator
    box(
      c,
      0,
      0,
      840,
      180,
      14,
      horizontal(c, 840, '#7d674f', '#ffedca', '#a28365', '#e6c49a'),
    )
    box(
      c,
      5,
      5,
      830,
      170,
      12,
      horizontal(c, 840, '#1b1b18', '#070908', '#252422'),
    )
    c.save()
    c.shadowBlur = 14
    c.shadowColor = theme.accent + '88'
    type(c, floors[i].code, 155, 89, '400 99px system-ui', theme.accent, 130)
    if (label === 'DESTINO') {
      const sign = a < b ? 1 : -1
      c.beginPath()
      c.moveTo(34, 90 + 12 * sign)
      c.lineTo(54, 90 - 12 * sign)
      c.lineTo(74, 90 + 12 * sign)
      c.strokeStyle = theme.accent
      c.lineWidth = 7
      c.stroke()
    }
    c.restore()
    box(c, 245, 32, 2, 116, 1, '#ffffff44')
    type(c, label, 293, 52, '500 24px system-ui', theme.accent, 495, 5, 'left')
    type(
      c,
      floors[b].name,
      292,
      114,
      '500 49px system-ui',
      theme.paper,
      495,
      0,
      'left',
    )
    for (let j = 0; j < floors.length; j++)
      box(
        c,
        28 + (j * 784) / floors.length,
        158,
        Math.max(1, 784 / floors.length - 5),
        3,
        0,
        j === i ? theme.accent : '#ffffff33',
      )
    screen.material.map.needsUpdate = true
  }
  paint()
  sound.fx('slide')
  function tick(now, ready) {
    const t = now - start
    const smooth = T.MathUtils.smootherstep
    const progress = T.MathUtils.clamp((t - close) / duration, 0, 1)
    if (t >= close && !motor) {
      sound.fx('motor')
      motor = true
    }
    if (progress === 1 && ready && arrival === null) {
      arrival = now
      sound.fx('arrival')
    }
    const i =
      a +
      Math.sign(b - a) *
        Math.floor(
          (0.36 * progress + 0.64 * smooth(progress, 0, 1)) * Math.abs(b - a) +
            1e-6,
        )
    const label =
      arrival !== null ? 'LLEGADA' : progress === 1 ? 'PREPARANDO' : 'DESTINO'
    if (prev !== label + i) {
      prev = label + i
      indicate(i, label)
    }
    const offset = arrival === null ? -1 : now - arrival - (reduced ? 0 : 245)
    if (!opening && offset >= 0) {
      sound.fx('slide')
      opening = true
    }
    const open = smooth(offset, 0, reduced ? 90 : 815)
    const cover = smooth(t, 0, close)
    const envelope = smooth(t, 0, close * 0.58) * (1 - smooth(open, 0.64, 1))
    for (const m of g.children) m.material.opacity = envelope
    keys.material.opacity = cover * (1 - open)
    leaves.forEach((leaf, i) => {
      leaf.material.opacity = reduced
        ? envelope
        : smooth(t, 0, 120) * (1 - smooth(open, 0.95, 1))
      leaf.position.x = (i ? 1 : -1) * (0.357 + 0.73 * (1 - cover + open))
    })
    // La proyección de los ojos de WebXR siempre la determina el visor.
    if (ctx.camera && !ctx.xr && !reduced) {
      const cam = ctx.camera,
        ratio = cam.aspect
      const target = Math.max(
        80,
        Math.min(118, T.MathUtils.radToDeg(2 * Math.atan(1.12 / ratio))),
      )
      cam.fov = T.MathUtils.lerp(ctx.baseFov ?? cam.fov, target, envelope)
      cam.rotation.x = T.MathUtils.lerp(
        T.MathUtils.degToRad(ctx.pitch),
        -0.035,
        envelope,
      )
      cam.updateProjectionMatrix()
      // Reencuadrar la consola a la derecha en vertical, sin pegarla a la hoja.
      const narrow = ratio < 0.74
      const span = Math.tan((target * Math.PI) / 360) * ratio
      g.scale.x = narrow ? Math.min(1.0, span * 1.14) : 1
      g.position.x = narrow ? -span * 0.34 * Math.cos(bearing) : 0
      g.position.z = narrow ? -span * 0.34 * Math.sin(bearing) : 0
      keys.scale.x = 1 / g.scale.x
      keys.position.x = 1.093
      screen.scale.x = 1 / Math.max(g.scale.x, 0.76)
    }
    return { closed: t >= close, done: open === 1, queued }
  }
  tick(start, false)
  return { tick, board: keys, remove: () => dispose(g) }
}
