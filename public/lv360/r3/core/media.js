import * as T from '../vendor/three.js'
import { applyGrade } from './fade.js'
const faces = [
  ['f', 0, 0, -1, 0, 0],
  ['r', 1, 0, 0, 0, -90],
  ['b', 0, 0, 1, 0, 180],
  ['l', -1, 0, 0, 0, 90],
  ['u', 0, 1, 0, 90, 0],
  ['d', 0, -1, 0, -90, 0],
]
const rad = T.MathUtils.degToRad
export function dispose(group) {
  group.removeFromParent()
  group.traverse((o) => {
    o.geometry?.dispose()
    o.material?.map?.dispose()
    o.material?.dispose()
  })
}
export function loader(model, renderer, softness, frame) {
  const { p } = model,
    base = '/lv360/r3/showrooms/' + p.id + '/'
  // Mantener la misma resolución durante toda la visita y al girar el teléfono.
  const compact=renderer.capabilities.maxTextureSize<3816 ||
    !!navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType||'') ||
    (matchMedia('(pointer:coarse)').matches && Math.min(innerWidth,innerHeight)<900 && !/Quest|OculusBrowser/i.test(navigator.userAgent))
  const cache = new Map(),
    limit = (matchMedia('(max-width:820px)').matches ? 16 : 28) * 1048576
  let used = 0,
    generation = 0
  function get(url, priority = 'high') {
    let item = cache.get(url)
    if (item) {
      cache.delete(url)
      cache.set(url, item)
      return item.promise
    }
    item = {}
    cache.set(url, item)
    async function receive() {
      const cancel = new AbortController()
      let timer
      // El plazo se renueva mientras hay actividad de red.
      const arm = () => {
        clearTimeout(timer)
        timer = setTimeout(
          () => cancel.abort(),
          priority === 'low' ? 12000 : 25000,
        )
      }
      arm()
      try {
        const res = await fetch(url, { priority, signal: cancel.signal })
        if (!res.ok) throw Error('HTTP ' + res.status)
        if (p.preview && res.headers.get('X-RV360-Demo') === 'generate') {
          const match = url.match(
            /^\/fixtures\/(room|empty|bed|kitchen|lobby|aerial)-([frblud])\.webp/,
          )
          if (!match) throw Error('Muestra no registrada')
          clearTimeout(timer)
          const { synthetic } = await import('./demo.js')
          const blobs = await synthetic(match[1])
          return blobs['frblud'.indexOf(match[2])].arrayBuffer()
        }
        if (!res.body) return await res.arrayBuffer()
        const reader = res.body.getReader(),
          chunks = []
        let size = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          chunks.push(value)
          size += value.length
          arm()
        }
        const out = new Uint8Array(size)
        let k = 0
        for (const chunk of chunks) {
          out.set(chunk, k)
          k += chunk.length
        }
        return out.buffer
      } finally {
        clearTimeout(timer)
      }
    }
    item.promise = receive()
      .then((buf) => {
        item.bytes = buf.byteLength
        used += item.bytes
        for (const [k, old] of cache) {
          if (used <= limit) break
          if (old.bytes) {
            cache.delete(k)
            used -= old.bytes
          }
        }
        return buf
      })
      .catch((err) => {
        cache.delete(url)
        throw err
      })
    return item.promise
  }
  function source(s, empty, original=false) {
    let m=(empty && s.alternate)||s.media
    if(!original && !p.preview && compact && m.side>1296)
      m={faces:m.faces.replace('cubos/','movil/'),side:1296,compact:true}
    const test =
      !empty && s.sample
        ? s.sample
        : s.axis != null
          ? 'street'
          : model.floors.has(s.id)
            ? 'hall'
            : empty
              ? 'empty'
              : 'room'
    const paths = faces.map(([f]) =>
      p.preview
        ? '/fixtures/' + test + '-' + f + '.webp?' + p.id
        : base + m.faces.replace('{face}', f),
    )
    const zone =
      !p.preview &&
      m.zone &&
      window.OffscreenCanvas &&
      window.Worker &&
      window.createImageBitmap
        ? p.zones[m.zone]
        : null
    const parts = zone
      ? [...new Set(zone.codes)].map((code) => [
          code,
          base + zone.path + parseInt(code, 36) + '.bin',
        ])
      : []
    return { side: p.preview ? 2600 : m.side, paths, zone, parts, compact:m.compact }
  }
  async function assemble({ zone, parts }) {
    const worker = new Worker(new URL('./tiles.js', import.meta.url))
    let timer
    try {
      return await new Promise((ok, fail) => {
        timer = setTimeout(() => fail(Error('Tiempo de teselas')), 24000)
        worker.onerror = worker.onmessageerror = fail
        worker.onmessage = ({ data }) =>
          data.images ? ok(data.images) : fail(Error('Paquete inválido'))
        worker.postMessage({ id: 1, codes: zone.codes })
        for (const [code, url] of parts)
          get(url)
            .then((buf) => worker.postMessage({ id: 1, code, buf }))
            .catch(fail)
      })
    } finally {
      clearTimeout(timer)
      worker.terminate()
    }
  }
  async function decode(url) {
    let buf
    try {
      buf = await get(url)
    } catch (err) {
      if (/^HTTP 4/.test(err.message) || !navigator.onLine) throw err
      await new Promise((ok) => setTimeout(ok, 400))
      buf = await get(url)
    }
    const blob = new Blob([buf])
    if (window.createImageBitmap)
      return createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
    const img = new Image()
    img.src = URL.createObjectURL(blob)
    try {
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(img.src)
    }
  }
  async function load(s, empty, original=false) {
    generation++
    const src = source(s, empty, original)
    if (src.side > renderer.capabilities.maxTextureSize)
      throw Error('El dispositivo no admite la resolución nativa')
    let images,
      missed = false,
      corrupt = false
    if (src.zone)
      try {
        images = await assemble(src)
      } catch {
        console.warn('Se usarán las caras completas')
      }
    if (!images) {
      const results = await Promise.allSettled(src.paths.map(decode))
      images = results.map((r, i) => {
        if (r.status === 'rejected') {
          if (r.reason?.name === 'InvalidStateError') corrupt = true
          else missed = true
          console.warn('Vista', s.id, faces[i][0], r.reason?.message)
        }
        return r.value
      })
    }
    if (
      images.some((img) => img?.width !== src.side || img.height !== src.side)
    ) {
      images.forEach((img, i) => {
        if (img?.width === src.side && img?.height === src.side) return
        const item = cache.get(src.paths[i])
        if (item?.bytes) used -= item.bytes
        cache.delete(src.paths[i])
      })
      images.forEach((i) => i?.close?.())
      if(src.compact && source(s,empty,true).side<=renderer.capabilities.maxTextureSize)
        return load(s,empty,true)
      throw Error(
        missed
          ? 'No se completó la descarga. Comprueba tu conexión.'
          : corrupt
            ? 'No se pudo leer una de las imágenes.'
            : 'Las imágenes tienen tamaños incompatibles.',
      )
    }
    const group = new T.Group()
    group.userData = { key: s.id, variant: empty }
    try {
      for (const [i, [, x, y, z, rx, ry]] of faces.entries()) {
        const img = images[i],
          map = new T.Texture(img)
        if (img.close) {
          map.flipY = false
          map.repeat.y = -1
          map.offset.y = 1
          map.addEventListener('dispose', () => img.close())
        }
        map.anisotropy = Math.min(
          2,
          renderer.capabilities.getMaxAnisotropy() || 1,
        )
        map.needsUpdate = true
        const mesh = new T.Mesh(
          new T.PlaneGeometry(40.02, 40.02),
          new T.MeshBasicMaterial({ map }),
        )
        mesh.position.set(x * 20, y * 20, z * 20)
        mesh.rotation.set(rad(rx), rad(ry), 0)
        mesh.frustumCulled = false
        applyGrade(mesh, softness)
        group.add(mesh)
        await frame()
        renderer.initTexture(map)
      }
      return group
    } catch (err) {
      dispose(group)
      images.forEach((i) => i.close?.())
      throw err
    }
  }
  async function hint(s, empty, prev) {
    if (
      navigator.connection?.saveData ||
      /2g|3g/.test(navigator.connection?.effectiveType)
    )
      return
    const token = ++generation
    const next = [...model.edges(s.id, empty).values()].filter(
      (l) => l.kind !== 'lift' && l.to !== prev,
    )
    const first = model.scenes.get(s.prefer || next[0]?.to)
    const batch = []
    if (first) batch.push(source(first, empty && !!first.alternate))
    if (s.alternate) batch.push(source(s, !empty))
    const paths = batch.flatMap((b) =>
      b.zone ? b.parts.map((x) => x[1]) : b.paths,
    )
    for (let i = 0; i < paths.length && token === generation; i += 4)
      await Promise.allSettled(paths.slice(i, i + 4).map((u) => get(u, 'low')))
  }
  return {
    load,
    hint,
    source,
    get bytes() {
      return used
    },
  }
}
