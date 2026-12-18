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
// Una sola geometría para la pantalla táctil y las coordenadas UV de la cabina.
export function elevatorPanel(floors, theme, cabin = false) {
  const roof = floors.filter(f => f.code === 'AZ')
  const garages = floors.filter(f => /^S\d+$/.test(f.code))
  const levels = floors.filter(f => !roof.includes(f) && !garages.includes(f))
  const rows = []
  if (roof.length) rows.push(roof)
  for (let i = Math.ceil(levels.length / 4) - 1; i >= 0; i--)
    rows.push(levels.slice(i * 4, i * 4 + 4))
  if (garages.length) rows.push(garages)

  const pad = cabin ? 14 : 0
  const width = 336 + pad * 2, height = rows.length * 66 + pad * 2
  const cells = rows.flatMap((row, r) => row.map((f, col) => {
    const w = 336 / row.length
    return { f, x: pad + (col + .5) * w, y: pad + (r + .5) * 66, w, h: 66 }
  }))
  const c = surface(width, height, 3)
  function paint(selected, queued = null, focus = null) {
    // El lienzo se adapta al alto disponible sin deformar números ni iconos.
    const sx = c.canvas.clientWidth / width || 1
    const sy = c.canvas.clientHeight / height || 1
    c.setTransform(3 / sx, 0, 0, 3 / sy, 0, 0)
    c.clearRect(0, 0, width * sx, height * sy)
    if (cabin) {
      box(c, 0, 0, width, height, 18, horizontal(c, width, '#917957', '#f8ddaa', '#988061'))
      box(c, 3, 3, width - 6, height - 6, 16, '#0b282e')
    }
    for (const cell of cells) {
      const { f } = cell
      const lit = f.hall === selected || f.hall === queued
      const hover = f.hall === focus && !lit
      const top = f.code === 'AZ'
      const base = garages.includes(f)
      const k = Math.min(1, sx, sy * 1.25)
      const h = Math.min(cell.h * sy - 10 * k, cell.w * sx - 10 * k, 60)
      const w = top || base ? cell.w * sx - 10 * k : h
      c.save()
      c.translate(cell.x * sx, cell.y * sy)
      const fill = gradient(c.createLinearGradient(0, -h/2, 0, h/2),
        ...(lit ? ['#ffda9d', '#efb96f'] : hover ? ['#315762', '#1b4149'] : ['#183e46', '#0b282f']))
      const gold = lit ? theme.ink : theme.accent
      const edge = lit || hover ? theme.accent : top ? '#f6cb84bb' : '#fff3d870'
      c.shadowColor = lit ? '#ffbd6059' : '#0014198a'
      c.shadowBlur = lit ? 11 : 6
      c.shadowOffsetY = 2
      box(c, -w/2, -h/2, w, h, h/2, fill, edge, hover ? 1.8 : 1)
      c.shadowColor = 'transparent'
      if (!top && !base) {
        box(c, -h/2+3.5, -h/2+3.5, h-7, h-7, h/2-3.5,
          'transparent', lit ? '#78502075' : hover ? '#f6cb8480' : '#eac89640')
      }
      c.scale(k, k)
      if (top) {
        c.strokeStyle = gold
        c.lineWidth = 1.55
        c.lineCap = 'round'
        c.stroke(new Path2D('M-56 4h22m-18 4h14m-14-4a7 7 0 0 1 14 0m-7-10v-3m-7 5-2-2m16 2 2-2'))
        type(c, f.name, 15, 1, '600 17px ' + theme.font, gold, 140)
      } else {
        type(c, f.code, 0, 1, (base ? '600 17px ' : '550 21px ') + theme.font,
          base || lit || hover ? gold : theme.paper, 60)
      }
      c.restore()
    }
  }
  return { canvas: c.canvas, width, height, cells, paint }
}
