// Acabados dibujados localmente. El selector, la cabina y la Isla comparten la tecla.
export function surface(w, h, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  return c
}
export function gradient(g, ...colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
export const horizontal = (c, w, ...colors) =>
  gradient(c.createLinearGradient(0, 0, w, 0), ...colors)
export const vertical = (c, h, ...colors) =>
  gradient(c.createLinearGradient(0, 0, 0, h), ...colors)
export function box(c, x, y, w, h, r, fill, edge, sw = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (edge) {
    c.lineWidth = sw
    c.strokeStyle = edge
    c.stroke()
  }
}
export function disk(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
export function type(
  c,
  str,
  x,
  y,
  font,
  color,
  width,
  tracking = 0,
  align = 'center',
) {
  c.save()
  c.font = font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  if ('letterSpacing' in c) c.letterSpacing = tracking + 'px'
  c.fillText(str, x, y, width)
  c.restore()
}
export function grain(c, w, h, amount = 0.1, seed = 372) {
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  c.save()
  for (let j = 0; j < h * 4; j++) {
    c.fillStyle = rand() > 0.49 ? '#fffcf4' : '#110904'
    c.globalAlpha = amount * rand()
    c.fillRect(
      -w * 0.24 + rand() * w,
      j * 0.25,
      w * (0.06 + rand() * 0.85),
      0.38 + rand() * 0.32,
    )
  }
  c.restore()
}
export function bolt(c, x, y, r) {
  c.save()
  c.translate(x, y)
  c.rotate(x % 2 ? 0.6 : -0.7)
  disk(c, 0, 0.6, r + 1, '#ffeddc99')
  disk(c, 0, 0, r + 0.5, '#2c211b')
  disk(c, 0, 0, r, vertical(c, r, '#f6ead7', '#8f8071'))
  box(c, -r * 0.73, -r * 0.12, r * 1.46, r * 0.25, 0.2, '#382c26')
  c.restore()
}
export function keycap(c, x, y, r, code, t, lit = false, focus = false) {
  c.save()
  c.translate(x, y)
  c.scale(r / 40, r / 40)
  const diag = (...colors) =>
    gradient(c.createLinearGradient(-20, -33, 20, 33), ...colors)
  c.shadowColor = '#13090094'
  c.shadowBlur = 6
  c.shadowOffsetY = 4
  disk(c, 0, 0, 40, '#201a15')
  c.shadowColor = 'transparent'
  disk(
    c,
    0,
    0,
    39.3,
    diag('#4d4033', '#fcf4e2', '#594334', '#ffebbd', '#b3a48b'),
  )
  disk(c, 0, 0, 37.6, '#100f0e')
  if (lit || focus) {
    c.shadowColor = t.accent
    c.shadowOffsetY = 0
    c.shadowBlur = lit ? 15 : 8
  }
  disk(c, 0, 0, 35.8, lit || focus ? t.accent : '#5f5750')
  c.shadowBlur = 0
  disk(c, 0, 0, lit ? 32.7 : 34, '#171511')
  disk(c, 0, 0, 32, diag('#fffcf2', '#776555', '#3d342d', '#b5a791', '#f5e3c7'))
  const rings = [
    '#25231f',
    '#494744',
    '#353331',
    '#22211e',
    '#403e39',
    '#272623',
    '#1b1917',
    '#35322e',
    '#56534c',
    '#252320',
    '#191917',
    '#302e2a',
    '#25231f',
  ]
  disk(
    c,
    0,
    0,
    30.6,
    gradient(
      c.createConicGradient?.(-0.6, 0, 0) ||
        c.createLinearGradient(-32, 0, 32, 0),
      ...rings,
    ),
  )
  c.clip()
  if (lit || focus) {
    c.fillStyle = t.accent + (lit ? '26' : '0f')
    c.fillRect(-32, -32, 64, 64)
  }
  type(c, code, 0, 1.7, '500 27px system-ui', '#000b', 53)
  type(c, code, 0, 0.2, '500 27px system-ui', lit ? t.accent : t.paper, 53)
  c.restore()
}
export function floorCells(floors) {
  // Conservar el orden de recorrido del teclado. Las cotas altas ocupan las filas superiores.
  const rows = Math.ceil(floors.length / 3),
    bottom = floors.length - 3 * (rows - 1)
  return floors.map((f, i) => ({
    f,
    col: i < bottom ? i + (3 - bottom) / 2 : (i - bottom) % 3,
    row: i < bottom ? rows - 1 : rows - 2 - Math.floor((i - bottom) / 3),
  }))
}
export function panelArt(p, t, scene) {
  const cells = floorCells(p.floors),
    W = 372,
    H = 226 + Math.ceil(cells.length / 3) * 98
  const current = p.floors.find((f) => [f.hall, f.landing,...(f.corridors||[])].includes(scene.id))
  const c = surface(W, H, 3)
  const trim = horizontal(
    c,
    W,
    '#342e27',
    '#ffe9c1',
    '#8b7765',
    '#fff6d9',
    '#544536',
    '#fff8e5',
    '#6f6452',
  )
  box(c, 1, 1, W - 2, H - 2, 20, '#251d16', '#100e0a')
  box(c, 3, 3, W - 6, H - 6, 18, trim)
  box(c, 5, 5, W - 10, H - 10, 16, '#3b2b1b')
  box(
    c,
    7,
    7,
    W - 14,
    H - 14,
    15,
    horizontal(
      c,
      W,
      '#907c69',
      '#d1bca3',
      '#ecddc7',
      '#f7ead9',
      '#d6c2a8',
      '#ccb69b',
      '#d9c8ad',
      '#a18b74',
    ),
    '#ffffffbf',
    1.1,
  )
  c.save()
  c.clip()
  c.fillStyle = t.metal + '30'
  c.fillRect(0, 0, W, H)
  c.fillStyle = vertical(c, H, '#fffcf025', '#ffffff10', '#36271926')
  c.fillRect(0, 0, W, H)
  grain(c, W, H, 0.068)
  c.restore()
  const ink = '#32291f'
  type(c, t.brand, 186, 40.8, '500 24px ' + t.font, '#fff3dc', 238, 0.3)
  type(c, t.brand, 186, 40, '500 24px ' + t.font, ink, 238, 0.3)
  box(c, 26, 69, 320, 74, 9, '#2b251e', '#fffae2', 1.4)
  box(
    c,
    28,
    71,
    316,
    70,
    8,
    gradient(
      c.createLinearGradient(34, 65, 245, 168),
      '#363331',
      '#161716',
      '#0e0e0e',
      '#262523',
      '#171715',
    ),
    '#090909',
    2,
  )
  c.save()
  c.shadowColor = t.accent + '88'
  c.shadowBlur = 15
  if (current)
    type(c, current.code, 73, 105, '400 37px system-ui', t.accent, 59)
  else {
    c.lineWidth = 2.4
    c.strokeStyle = t.accent
    c.beginPath()
    for (let i = 0; i < 3; i++) {
      c.moveTo(59 + i * 4, 118)
      c.lineTo(59 + i * 4, 103)
      c.arc(72, 103, 13 - i * 4, Math.PI, Math.PI * 2)
      c.lineTo(85 - i * 4, 118)
    }
    c.stroke()
  }
  c.restore()
  box(c, 112, 87, 1, 37, 0, '#fff3')
  type(
    c,
    current ? 'PISO ACTUAL' : 'ACCESO DIRECTO',
    130,
    94,
    '600 9px system-ui',
    t.accent,
    147,
    1.6,
    'left',
  )
  type(
    c,
    current?.name || scene.name,
    130,
    115,
    '500 17px system-ui',
    t.paper,
    151,
    0,
    'left',
  )
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 6; y++) {
      disk(c, 299 + x * 6, 90 + y * 6 + 0.9, 1.3, '#ffffff40')
      disk(c, 299 + x * 6, 90 + y * 6, 1.4, '#070706')
    }
  type(c, 'SELECCIONA UN PISO', 186, 165, '650 10px system-ui', ink, 183, 1.7)
  for (const x of [32, 283]) box(c, x, 165, 57, 0.85, 0, '#352d2480')
  for (const cell of cells) {
    const { f, col, row } = cell
    const x = 82 + col * 104,
      y = 219 + row * 98
    const labels = p.doors
      .filter((d) => [f.hall,...(f.corridors||[])].includes(d.hall))
      .map((d) => d.plate)
    const caption = labels.length ? labels.join(' · ') : f.name
    Object.assign(cell, { x, y, caption })
    keycap(c, x, y, 34, f.code, t, f === current)
    type(c, caption, x, y + 46, '600 12px system-ui', ink, 96, 0.1)
  }
  for (const x of [28, W - 29]) bolt(c, x, H - 26, 4)
  for (const x of [61, 223]) box(c, x, H - 27, 88, 1, 0, '#22160966')
  type(c, t.symbol, 186, H - 26, '600 13px ' + t.font, ink, 51, 2)
  return { canvas: c.canvas, W, H, cells }
}
