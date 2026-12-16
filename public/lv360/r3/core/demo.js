import * as T from '../vendor/three.js'
export async function renderSample(kind) {
  const r = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  })
  r.setSize(2600, 2600)
  const c = new T.PerspectiveCamera(90, 1, 0.02, 220)
  c.position.set(0, 1.65, 0)
  const light = new T.DirectionalLight(0xfff1cf, 2.17)
  light.position.set(12, 6, 4)
  r.shadowMap.autoUpdate = false
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFSoftShadowMap
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 0.01,
    far: 70,
  })
  light.shadow.bias = -0.00008
  light.shadow.normalBias = 0.009

  let seed = 81
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const world = new T.Scene()
  r.shadowMap.needsUpdate = true
  function canvas(w, h) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c.getContext('2d')
  }
  function apply(obj, g, rx = 1, ry = 1, rot = 0) {
    const map = new T.CanvasTexture(g.canvas)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(rx, ry)
    map.rotation = rot
    obj.material.map = map
    obj.material.color.set(0xffffff)
    return obj
  }
  const veneer = canvas(512, 1024)
  for (let i = 0; i < 512; i++) {
    veneer.fillStyle =
      'hsl(' +
      (23 + random() * 7) +
      ' 36% ' +
      (28 + random() * 12 + 4 * Math.cos(i * 0.24)) +
      '%)'
    veneer.fillRect(i, 0, 1, 1024)
    for (let j = 0; j < 5; j++) {
      veneer.fillStyle = random() > 0.5 ? '#00000012' : '#ffc27b16'
      veneer.fillRect(i, random() * 1024, 1, random() * 320)
    }
  }
  const woven = canvas(512, 512)
  woven.fillStyle = '#c8b8a6'
  woven.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 512; i++) {
    woven.fillStyle = random() > 0.5 ? '#ffffff42' : '#160e0021'
    woven.fillRect(i, 0, 1, 512)
    woven.fillStyle = random() > 0.5 ? '#ffffff32' : '#160e0021'
    woven.fillRect(0, i, 512, 1)
  }
  function shade(x, z, w, h, opacity = 0.64) {
    const geo = new T.PlaneGeometry(w, h)
    const ctx = canvas(128, 128),
      gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, '#180900')
    gr.addColorStop(0.5, '#1a09009f')
    gr.addColorStop(1, '#13090000')
    ctx.fillStyle = gr
    ctx.fillRect(0, 0, 128, 128)
    const a = mesh(
      geo,
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(ctx.canvas),
        transparent: true,
        opacity,
        depthWrite: false,
      }),
      x,
      0.025,
      z,
    )
    a.rotation.x = -Math.PI / 2
    a.castShadow = false
  }
  function cushion(x, y, z, w, h, d, r, color, cloth = true) {
    let g = new T.BoxGeometry(w, h, d, 14, 12, 14),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(p, i),
        u = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r),
        base = v.clone().clamp(u.clone().negate(), u)
      const out = v.sub(base).normalize().multiplyScalar(r).add(base)
      p.setXYZ(i, out.x, out.y, out.z)
    }
    g.computeVertexNormals()
    const obj = mesh(g, mat(color), x, y, z)
    if (cloth) {
      apply(obj, woven, w * 2, h * 2)
      obj.material.color.set(color)
    }
    return obj
  }
  function cylinder(x, y, z, r, h, col, base = r) {
    return mesh(new T.CylinderGeometry(r, base, h, 48), mat(col), x, y, z)
  }
  function lamp(x, z) {
    cylinder(x, 2.88, z, 0.009, 1.18, 0x372c1f)
    cylinder(x, 2.35, z, 0.049, 0.22, 0xbc8950)
    const shade = ball(x, 2.18, z, 0.188, 0xfff4d8)
    shade.material.emissive.set(0xffe1b7)
    const l = new T.PointLight(0xffcf8b, 2.1, 3)
    l.position.set(x, 2.1, z)
    world.add(l)
  }
  function plant(x, z, h) {
    shade(x, z, 1.4, 1.4)
    cylinder(x, 0.28, z, 0.274, 0.56, 0xb2a185, 0.212)
    for (let i = 0; i < 14; i++) {
      let t = i * 2.4,
        H = h * (0.5 + random() * 0.48),
        px = x + Math.sin(t) * 0.24,
        pz = z + Math.cos(t) * 0.24
      cylinder(px, H * 0.5, pz, 0.008, H, 0x3e421f)
      for (let j = 0; j < 12; j++) {
        let phi = j * 2.4 + t,
          r = 0.1 + random() * 0.19
        const leaf = mesh(
          new T.SphereGeometry(1, 8, 5),
          mat([0x455337, 0x545d33, 0x243828, 0x65734a][j % 4]),
          px + r * Math.cos(phi),
          H * (0.65 + j * 0.032),
          pz + r * Math.sin(phi),
        )
        leaf.scale.set(0.068, 0.013, 0.19)
        leaf.rotation.set(random() - 0.25, phi, random() * 2)
      }
    }
  }

  const mat = (color) =>
    new T.MeshLambertMaterial({ color, side: T.DoubleSide })
  function mesh(g, m, x, y, z) {
    const a = new T.Mesh(g, m)
    a.position.set(x, y, z)
    a.castShadow = a.receiveShadow = true
    world.add(a)
    return a
  }
  function box(x, y, z, w, h, d, color) {
    return mesh(new T.BoxGeometry(w, h, d), mat(color), x, y, z)
  }
  function ball(x, y, z, s, col) {
    return mesh(new T.DodecahedronGeometry(s, 1), mat(col), x, y, z)
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(135, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 v; void main(){gl_FragColor=vec4(mix(vec3(.99,.9,.74),vec3(.28,.61,.81),smoothstep(-.08,.94,normalize(v).y)),1.);}',
    }),
  )
  world.add(sky, light, new T.HemisphereLight(0xfff8eb, 0xffe2c3, 1.46))
  world.fog = new T.FogExp2(0xf2dece, 0.013)
  const wood = 0x9f6544,
    white = 0xfff3dd,
    black = 0x27373a
  function tree(x, z, h) {
    box(x, h * 0.31, z, h * 0.048, h * 0.66, h * 0.048, wood)
    for (let j = 0; j < 22; j++) {
      const t = j * 2.4,
        rad = h * random() * 0.27
      ball(
        x + Math.cos(t) * rad,
        h * (0.62 + 0.35 * random()),
        z + Math.sin(t) * rad,
        h * (0.09 + 0.11 * random()),
        [0x567744, 0x758c4d, 0x314d34, 0x99a766][j % 4],
      )
    }
  }
  for (let i = 0; i < 82; i++) {
    const t = i * 0.47,
      d = 32 + random() * 44,
      h = 3 + random() * 20
    box(
      d * Math.cos(t),
      h / 2,
      d * Math.sin(t),
      4 + random() * 7,
      h,
      6,
      [0xcbb29c, 0xe7dece, 0x778789][i % 3],
    )
  }
  box(0, -0.16, 0, 170, 0.2, 170, 0xd9c6ae)
  if (kind === 'street' || kind === 'aerial') {
    for (let j = -3; j <= 3; j++)
      for (let i = -5; i <= 5; i++)
        box(2 * i, -0.03, 2 * j, 1.988, 0.06, 1.988, 0xd1c3ac)
    box(0, 0, 5, 70, 0.04, 4, 0x626967)
    for (const x of [-18, -12, -7, 7, 11, 17])
      for (const z of [-4, 8]) tree(x, z, 4 + random() * 5)
    box(0, 10, -12, 13, 20, 6, white)
    for (let i = 0; i < 7; i++) {
      const y = i * 2.92
      box(0, y + 1.45, -8.97, 12.32, 2.69, 0.12, 0x374d58)
      box(0, y, -8, 13, 0.24, 2.7, white)
      for (let j = -6; j <= 6; j++)
        box(j, y + 1.46, -8.86, 0.055, 2.91, 0.08, black)
      if (i) {
        for (let j = -30; j <= 30; j++)
          box(j / 5, y + 0.58, -6.74, 0.027, 1, 0.03, black)
        box(0, y + 1.08, -6.74, 12.1, 0.04, 0.06, black)
        for (const x of [-4.3, 4.3]) {
          box(x, y + 0.32, -7.13, 2.9, 0.54, 0.74, 0xc4a08b)
          for (let j = 0; j < 11; j++)
            ball(
              x - 1.2 + j * 0.24,
              y + 0.7 + random() * 0.27,
              -7.14,
              0.28,
              0x537145,
            )
        }
      }
    }
    for (const x of [-6.3, -2.04, 2.04, 6.3])
      box(x, 10.3, -7.96, 0.36, 20.6, 2.71, white)
    for (let i = 0; i < 16; i++)
      apply(
        box(-1.46 + i * 0.22, 11.62, -6.72, 0.102, 17.63, 0.22, wood),
        veneer,
        1,
        6,
      )
    box(0, 2.85, -6.6, 5, 0.24, 3.8, black)
    for (const x of [-4, 4]) {
      box(x, 0.35, -5.92, 3.42, 0.7, 1.16, 0xd6b697)
      for (let i = 0; i < 14; i++)
        ball(x - 1.52 + i * 0.24, 0.76 + random() * 0.25, -5.9, 0.42, 0x587449)
      tree(x, -5.9, 3.9)
    }
  } else {
    for (let i = -14; i <= 14; i++)
      for (let j = -2; j <= 2; j++)
        box(
          i * 0.32,
          -0.03,
          2.6 * j + (i % 2) * 1.3,
          0.318,
          0.06,
          2.596,
          [0xc19672, 0xc59d79, 0xd4ab86, 0xc1997b][Math.abs(i + j) % 4],
        )
    box(0, 3.45, 0, 8.45, 0.1, 8.45, white).castShadow = false
    for (let x = -3; x <= 3; x += 1.5)
      for (let z of [-2.8, 2.8]) cylinder(x, 3.371, z, 0.06, 0.08, black)
    for (const o of world.children)
      if (o.position?.y === -0.03 && o.geometry) {
        apply(o, veneer, 0.36, 1)
        o.material.color.set(0xffe5bf)
      }
    const ambient = new T.PointLight(0xffdaa5, 4.2, 7)
    ambient.position.set(-2, 2.85, -2)
    world.add(ambient)

    for (let k = 0; k < 4; k++) {
      const group = new T.Group()
      world.add(group)
      const wall = (...args) => group.add(box(...args))
      wall(0, 3.21, -4, 8.1, 0.5, 0.15, white)
      wall(0, 0.14, -4, 8.1, 0.28, 0.15, white)
      if (k === 1 || (k === 3 && kind !== 'kitchen')) {
        for (let i = -3; i <= 3; i++)
          wall(i * 1.24, 1.56, -4, 0.045, 3.12, 0.08, black)
        wall(0, 2.55, -4, 8, 0.04, 0.08, black)
        for (const x of [-3.8, 3.8])
          for (let i = 0; i < 14; i++)
            wall(
              x + i * 0.05,
              1.54,
              -3.84 + 0.09 * Math.cos(i * 2),
              0.06,
              3.08,
              0.09,
              0xeee1c9,
            )
      } else {
        const hall = kind === 'hall' || kind === 'lobby'
        wall(0, 1.7, -4, 8.2, 3.4, 0.15, hall ? 0xb9aa94 : white)
        for (let i = 0; i < 37; i++)
          wall(-4 + i * 0.054, 1.69, -3.87, 0.04, 3.4, 0.07, wood)
        if (hall || k === 2 || (kind === 'kitchen' && k === 3)) {
          wall(0, 1.26, -3.82, 2, 2.52, 0.13, black)
          for (const n of [-1, 1])
            wall(n * 0.454, 1.2, -3.73, 0.9, 2.4, 0.1, hall ? 0x988d7e : wood)
          wall(1.25, 1.42, -3.78, 0.18, 0.37, 0.1, black)
        } else {
          wall(0, 1.93, -3.86, 2.93, 1.54, 0.1, black)
          wall(0, 1.93, -3.78, 2.84, 1.47, 0.09, 0xe8cfab)
          wall(-0.6, 1.93, -3.71, 0.83, 1.46, 0.02, 0xb85430)
          wall(0.6, 1.71, -3.71, 1.52, 1, 0.02, 0x23464a)
        }
      }
      group.rotation.y = (k * Math.PI) / 2
    }
    for (let i = 0; i < 15; i++)
      tree(Math.cos(i) * 13, Math.sin(i) * 13, 5 + random() * 5)
    if (kind === 'room' || kind === 'empty') {
      for (let x of [-1.65, -1.05, -0.5]) if (kind === 'room') lamp(x, -1.65)
      if (kind === 'room') {
        plant(-2.97, -2.86, 2.39)
        shade(0, -2.67, 6.1, 2.8)
        shade(0, -1.27, 3.55, 1.34)
        apply(box(0, 0.009, -1.72, 5.2, 0.014, 3.33, white), woven, 5, 5)
        cushion(0, 0.235, -2.96, 4.18, 0.35, 1.29, 0.094, 0xd6dbdd)
        cushion(0, 0.65, -3.44, 4.1, 0.92, 0.33, 0.13, 0xfff6ee)
        for (let x of [-1.22, 0, 1.22]) {
          cushion(x, 0.482, -2.87, 1.218, 0.248, 1.03, 0.102, 0xfff9f0)
          cushion(
            x,
            0.838,
            -3.24,
            1.198,
            0.676,
            0.256,
            0.121,
            0xfff6e6,
          ).rotation.x = -0.14
        }
        for (const n of [-1, 1]) {
          cushion(n * 1.95, 0.613, -2.98, 0.34, 0.515, 1.36, 0.1, 0xf4e9de)
          cushion(
            n * 1.44,
            0.852,
            -2.94,
            0.622,
            0.622,
            0.249,
            0.12,
            0x5e725e,
          ).rotation.set(-0.23, 0, n * 0.16)
          cushion(
            n * 1.04,
            0.841,
            -2.81,
            0.5,
            0.5,
            0.216,
            0.105,
            0xbd7243,
          ).rotation.set(-0.2, 0, n * -0.09)
        }
        cylinder(-0.32, 0.24, -1.34, 0.54, 0.38, 0x553829, 0.48)
        cylinder(-0.32, 0.455, -1.34, 0.695, 0.07, 0xf2e3ce)
        cylinder(0.57, 0.196, -1.38, 0.36, 0.3, 0x41342d)
        cylinder(0.57, 0.374, -1.38, 0.48, 0.065, 0x805337)
        for (let j = 0; j < 3; j++)
          box(
            -0.12,
            0.52 + j * 0.041,
            -1.29,
            0.33,
            0.04,
            0.26,
            j % 2 ? black : 0xc8ad88,
          ).rotation.y = -0.2 + j * 0.09
        cylinder(-0.58, 0.59, -1.41, 0.132, 0.19, 0x493129, 0.09)
        for (let j = 0; j < 6; j++) {
          let o = ball(
            -0.58 + Math.sin(j) * 0.08,
            0.71,
            -1.41 + Math.cos(j) * 0.07,
            0.095,
            0x486044,
          )
          o.scale.y = 0.51
        }
      }
    } else if (kind === 'bed') {
      shade(0, -2.26, 4.6, 4.1)
      apply(box(0, 0.015, -2.34, 4.1, 0.02, 3.22, white), woven, 4, 4)
      cushion(0, 0.73, -3.53, 3.37, 1.42, 0.26, 0.1, 0x957458)
      cushion(0, 0.269, -2.33, 2.454, 0.37, 2.43, 0.15, 0x796957)
      cushion(0, 0.527, -2.33, 2.38, 0.33, 2.44, 0.14, 0xfffaf6)
      cushion(0, 0.666, -1.957, 2.44, 0.213, 1.796, 0.1, 0xfff6e7)
      cushion(0, 0.772, -1.67, 2.49, 0.08, 0.71, 0.037, 0x6a7267)
      for (const x of [-1, 1]) {
        apply(box(x * 1.61, 0.38, -3.13, 0.7, 0.53, 0.59, wood), veneer, 1, 1)
        lamp(x * 1.59, -3.07)
        cushion(x * 0.54, 0.99, -3.15, 1, 0.69, 0.28, 0.13, white).rotation.x =
          -0.33
        cushion(
          x * 0.36,
          0.893,
          -2.86,
          0.62,
          0.545,
          0.26,
          0.1,
          0xbd8668,
        ).rotation.x = -0.28
      }
      plant(2.7, -2.1, 2.48)
    } else if (kind === 'kitchen') {
      for (let x = -3; x <= 3; x++) {
        apply(box(x, 0.478, -3.38, 0.988, 0.91, 0.8, white), veneer)
        box(x, 2.35, -3.56, 0.989, 1.27, 0.61, 0x50473e)
      }
      box(0, 0.97, -3.35, 7.1, 0.105, 0.92, 0xfff5e6)
      box(0, 1.688, -3.288, 7, 0.025, 0.045, 0xffd987).material.emissive.set(
        0xffd690,
      )
      apply(box(0, 0.47, -1.36, 3.6, 0.94, 1.23, wood), veneer, 4, 1)
      box(0, 0.975, -1.36, 3.99, 0.112, 1.44, 0xf8f0df)
      for (let x of [-1.24, 0, 1.24]) {
        lamp(x, -1.59)
        cylinder(x, 0.325, -0.427, 0.046, 0.65, black)
        cylinder(x, 0.68, -0.427, 0.24, 0.08, wood)
        shade(x, -0.427, 1, 1)
      }
      plant(2.8, -3.14, 1.946)
    } else if (kind === 'lobby') {
      apply(box(0, 0.56, -2.1, 4.4, 1.12, 0.94, wood), veneer, 4, 1)
      box(0, 1.15, -2.1, 4.5, 0.083, 1.02, 0xffedd3)
      for (const x of [-1, 1]) {
        plant(2.91 * x, -2.51, 2.5)
        lamp(x, -1.96)
      }
    }
  }
  c.position.set(0, kind === 'aerial' ? 15 : 1.52, kind === 'aerial' ? 11 : 0)
  const face = (i) => {
    c.rotation.set(0, 0, 0)
    c.rotation.y = (-Math.PI / 2) * i
    if (i > 3) c.rotation.set(i === 4 ? Math.PI / 2 : -Math.PI / 2, 0, 0)
    r.render(world, c)
    return new Promise((ok, fail) =>
      r.domElement.toBlob(
        (blob) =>
          blob ? ok(blob) : fail(Error('Fallo al crear una textura de prueba')),
        'image/webp',
        0.88,
      ),
    )
  }
  try {
    const data = []
    for (let i = 0; i < 6; i++) data.push(await face(i))
    return data
  } finally {
    world.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
    })
    light.shadow.dispose()
    r.dispose()
    r.forceContextLoss()
  }
}

// Calcula bajo demanda en el propio navegador. Nunca guarda ni transmite las caras.
let previous = Promise.resolve()
const cache = new Map()
export function synthetic(kind) {
  if (!cache.has(kind)) {
    const request = previous.then(() => renderSample(kind))
    previous = request.then(
      () => {},
      () => cache.delete(kind),
    )
    cache.set(kind, request)
  }
  return cache.get(kind)
}
