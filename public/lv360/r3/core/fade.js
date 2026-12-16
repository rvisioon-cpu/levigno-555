import * as T from '../vendor/three.js'
export function panoramaTransition(center, dispose, reducedMotion, softness) {
  const uniforms = {
    cover: { value: 1 },
    edge: { value: 0 },
    glow: { value: 0 },
    forward: { value: new T.Vector3(0, 0, -1) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: [
      'varying vec3 direction;',
      'void main(){',
      ' direction=position;',
      ' gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform float cover, edge, glow;',
      'uniform vec3 forward;',
      'varying vec3 direction;',
      'void main(){',
      ' float alignment=dot(normalize(direction),forward);',
      ' float rim=1.0-smoothstep(0.42,1.0,alignment);',
      ' float alpha=clamp(cover+edge*rim,0.0,1.0);',
      ' vec3 warmth=vec3(0.145,0.105,0.06)*glow*(1.0-rim);',
      ' gl_FragColor=vec4(vec3(0.094,0.086,0.071)+warmth,alpha);',
      '}',
    ].join('\n'),
  })
  const veil = new T.Mesh(new T.SphereGeometry(6, 32, 20), material)
  veil.renderOrder = 5
  center.add(veil)
  let state,
    waiting = true,
    started = null
  function finish() {
    if (!state) return
    const { previous, room } = state
    softness.value = 0
    room.position.set(0, 0, 0)
    if (state.variant) {
      for (const face of state.variant.children) {
        const layer = face.userData.layer
        layer.part.value = 1
        layer.old.value = null
        layer.flip.value = 0
      }
      previous.visible = true
    }
    if (previous) {
      previous.removeFromParent()
      previous.renderOrder = 0
      previous.rotation.y = 0
      for (const { material } of previous.children) {
        material.opacity = 1
        material.transparent = false
        material.depthWrite = material.depthTest = true
      }
      dispose(previous)
    }
    veil.visible = false
    state = undefined
  }

  function begin(
    previous,
    room,
    onDone,
    direction,
    variant = null,
    directFloor = false,
    threshold = false,
  ) {
    finish()
    waiting = false
    state = {
      previous,
      onDone,
      room,
      direction,
      variant,
      directFloor,
      threshold,
      lastFrame: null,
      elapsed: 0,
      glow: uniforms.glow.value,
    }
    veil.visible = true
    if (!previous) return
    if (variant) {
      variant.children.forEach((face, index) => {
        const layer = face.userData.layer,
          map = previous.children[index].material.map
        layer.old.value = map
        layer.part.value = 0
        layer.flip.value = map.flipY === face.material.map.flipY ? 0 : 1
      })
      previous.visible = false
      uniforms.cover.value = uniforms.edge.value = 0
      return
    }
    room.parent.add(previous)
    previous.rotation.y = room.rotation.y
    previous.renderOrder = -10
    for (const { material } of previous.children) {
      material.transparent = true
      material.depthWrite = material.depthTest = false
    }
  }

  function update(time, headRotation) {
    if (!veil.visible) return
    uniforms.forward.value.set(0, 0, -1).applyQuaternion(headRotation)
    if (waiting) {
      started ??= time
      const t = (time - started) / 1000
      uniforms.glow.value = reducedMotion
        ? 0
        : (1 - Math.exp(-t * 3)) * (0.55 + 0.18 * Math.sin(t * 2.5))
      return
    }
    if (state.lastFrame !== null)
      state.elapsed += T.MathUtils.clamp(
        time - state.lastFrame,
        0,
        state.variant ? 25 : 40,
      )
    state.lastFrame = time
    const { previous, onDone } = state
    const duration = reducedMotion
      ? 220
      : !previous
        ? 920
        : state.variant
          ? 1160
          : state.directFloor
            ? 950
            : state.threshold
              ? 650
              : state.direction
                ? 390
                : 480
    const t = Math.min(1, state.elapsed / duration)
    const ease = t * t * t * (t * (t * 6 - 15) + 10)
    const pulse = 4 * ease * (1 - ease)
    const soften = !reducedMotion
    const walking = soften && state.direction && previous
    if (walking) {
      // Trasladar únicamente las dos esferas, nunca los ojos ni el horizonte.
      previous.position.copy(state.direction).multiplyScalar(-1.55 * ease)
      state.room.position
        .copy(state.direction)
        .multiplyScalar(1.15 * (1 - ease))
    }
    if (state.variant) {
      // La textura anterior permanece al 100 % hasta que están listas las seis caras.
      // Desenfocar gradualmente antes de la mezcla y recuperar el detalle al final.
      const blend = 0.5 - 0.5 * Math.cos(Math.PI * t)
      softness.value = soften ? 2.12 * Math.sin(Math.PI * t) ** 2 : 0
      for (const face of state.variant.children)
        face.userData.layer.part.value = blend
    } else if (previous) {
      const direct = state.directFloor
      const blend = direct
        ? T.MathUtils.smoothstep(t, 0.19, 0.81)
        : walking
          ? T.MathUtils.smoothstep(t, 0.26, 0.74)
          : ease
      const bridge = direct ? Math.sin(Math.PI * t) ** 2 : 0
      softness.value = soften ? 2.45 * bridge : 0
      for (const { material } of previous.children) material.opacity = 1 - blend
      if (state.threshold && soften) softness.value = 1.35 * pulse
      uniforms.cover.value = 0.36 * bridge
      uniforms.edge.value = walking
        ? (state.threshold ? 0.135 : 0.025) * pulse
        : 0.12 * bridge
    } else {
      uniforms.cover.value = 1 - ease
      uniforms.edge.value = soften ? 0.33 * pulse : 0
      uniforms.glow.value = state.glow * (1 - ease)
    }
    if (t === 1) {
      finish()
      onDone()
    }
  }
  return { begin, finish, update }
}
export function applyGrade(mesh, softness) {
  const mat = mesh.material
  mat.toneMapped = false
  // Mezclar las dos tomas del mismo ángulo en una sola pasada por ojo.
  // Los uniformes persisten aunque la cara entre por primera vez en el campo visual.
  const layer = (mesh.userData.layer = {
    old: { value: null },
    part: { value: 1 },
    flip: { value: 0 },
  })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      sfSoftness: softness,
      sfOld: layer.old,
      sfPart: layer.part,
      sfFlip: layer.flip,
    })
    const sample = `texture2D( map, vMapUv, sfSoftness );
     if(sfPart<1.0){
      vec2 uvOld=vec2(vMapUv.x,mix(vMapUv.y,1.0-vMapUv.y,sfFlip));
      vec4 prior=texture2D(sfOld,uvOld,sfSoftness);
      sampledDiffuseColor=mix(prior,sampledDiffuseColor,sfPart);
     }`
    const diffuse = T.ShaderChunk.map_fragment
      .replace('#ifdef DECODE_VIDEO_TEXTURE', '#if 1')
      .replace('texture2D( map, vMapUv );', sample)
    shader.fragmentShader =
      'uniform sampler2D sfOld; uniform float sfPart,sfFlip,sfSoftness;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', diffuse)
  }
}
