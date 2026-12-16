// Reconstrucción a tamaño nativo, sin reescalado ni segunda compresión.
// Recibir cada paquete en cuanto llegue permite solapar la red y el JPEG.
const jobs = new Map()
const side = 2600,
  step = 512,
  n = Math.ceil(side / step)
const order = 'frblud',
  source = 'fbudlr'
function drop(id, error) {
  const job = jobs.get(id)
  if (!job) return
  jobs.delete(id)
  job.queue.length = 0
  if (error) postMessage({ id, error: true })
}
async function paint(job, index, jpeg) {
  const tile = await createImageBitmap(jpeg, { colorSpaceConversion: 'none' })
  try {
    if (!jobs.has(job.id)) return
    const local = index % (n * n),
      face = Math.floor(index / (n * n))
    const x = (local % n) * step,
      y = Math.floor(local / n) * step
    if (
      tile.width !== Math.min(step, side - x) ||
      tile.height !== Math.min(step, side - y)
    )
      throw Error('Dimensiones')
    const canvas = (job.sides[face] ??= new OffscreenCanvas(side, side))
    canvas
      .getContext('2d', { alpha: false, willReadFrequently: true })
      .drawImage(tile, x, y)
    if (++job.ready === 216) {
      const images = Array.from(order, (f) =>
        job.sides[source.indexOf(f)].transferToImageBitmap(),
      )
      postMessage({ id: job.id, images }, images)
      jobs.delete(job.id)
    }
  } finally {
    tile.close()
  }
}
function pump(job) {
  while (job.queue.length && job.running < 12) {
    job.running++
    paint(job, ...job.queue.shift())
      .catch(() => drop(job.id, true))
      .finally(() => {
        job.running--
        pump(job)
      })
  }
}
self.onmessage = ({ data: { id, codes, code, buf, cancel } }) => {
  if (cancel) {
    drop(id)
    return
  }
  if (codes) {
    jobs.set(id, {
      id,
      codes,
      sides: [],
      seen: new Set(),
      parts: new Set(codes),
      queue: [],
      running: 0,
      ready: 0,
    })
    return
  }
  const job = jobs.get(id)
  if (!job) return
  try {
    if (!job.parts.delete(code)) throw Error('Paquete inesperado')
    const v = new DataView(buf)
    for (let i = 0; i < buf.byteLength; ) {
      const idx = v.getUint8(i),
        len = v.getUint32(i + 1, true)
      i += 5
      if (
        job.codes[idx] !== code ||
        job.seen.has(idx) ||
        len < 4 ||
        i + len > buf.byteLength ||
        v.getUint16(i) !== 0xffd8 ||
        v.getUint16(i + len - 2) !== 0xffd9
      )
        throw Error('Tesela inválida')
      job.seen.add(idx)
      job.queue.push([
        idx,
        new Blob([new Uint8Array(buf, i, len)], { type: 'image/jpeg' }),
      ])
      i += len
    }
    if (!job.parts.size && job.seen.size !== 216) throw Error('Faltan teselas')
    pump(job)
  } catch {
    drop(id, true)
  }
}
