export function planImage(p, m) {
  if (!p.preview) return '/lv360/r3/showrooms/' + p.id + '/' + m.image
  // Esquema de conectividad local. No representa muros medidos.
  const c = document.createElement('canvas')
  c.width = 900
  c.height = (900 * m.height) / m.width
  const g = c.getContext('2d')
  g.fillStyle = '#f7f4ec'
  g.fillRect(0, 0, c.width, c.height)
  g.strokeStyle = '#dbd6cb'
  g.lineWidth = 1
  for (let x = 0; x < c.width; x += 28)
    for (let y = 0; y < c.height; y += 28) g.strokeRect(x, y, 28, 28)
  g.lineWidth = 4
  g.strokeStyle = '#75664f'
  g.lineCap = 'round'
  for (const [id, x, y] of m.pins) {
    const s = p.scenes.find((s) => s.id === id)
    for (const link of s.links) {
      const b = m.pins.find(([k]) => k === link.to)
      if (!b) continue
      g.beginPath()
      g.moveTo(x * 9, (y * c.height) / 100)
      g.lineTo(b[1] * 9, (b[2] * c.height) / 100)
      g.stroke()
    }
  }
  return c.toDataURL()
}
