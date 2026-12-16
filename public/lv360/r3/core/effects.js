export function effects(enabled) {
  let ctx, noise
  const active = new Set()
  function stop() {
    for (const n of active) n.stop()
    active.clear()
  }
  function start() {
    if (!enabled()) return
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended' || ctx.state === 'interrupted')
        ctx.resume().catch(() => {})
    } catch {
      return
    }
  }
  function play(n, output, t, seconds, peak, attack) {
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, t + seconds)
    output.connect(env)
    env.connect(ctx.destination)
    active.add(n)
    n.onended = () => {
      active.delete(n)
      n.disconnect()
      output.disconnect()
      env.disconnect()
    }
    n.start(t)
    n.stop(t + seconds + 0.01)
  }
  function fx(name) {
    if (!enabled() || !['arrival', 'door', 'slide', 'motor'].includes(name))
      return
    start()
    if (!ctx || ctx.state === 'closed') return
    if (!noise) {
      noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 1.15),
        ctx.sampleRate,
      )
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const now = ctx.currentTime
    function hiss(delay, hz, seconds, level, q = 1) {
      const n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter()
      n.buffer = noise
      f.type = 'bandpass'
      f.frequency.value = hz
      f.Q.value = q
      n.connect(f)
      play(n, f, now + delay, seconds, level, Math.min(0.08, seconds * 0.22))
    }
    if (name === 'arrival') {
      const bell = ctx.createOscillator()
      bell.frequency.value = 1120
      play(bell, bell, now, 0.54, 0.035, 0.008)
    } else if (name === 'motor') {
      hiss(0, 120, 0.68, 0.28, 1.3)
      hiss(0.04, 370, 0.49, 0.08)
    } else if (name === 'slide') {
      hiss(0, 682, 0.49, 0.1, 0.65)
      hiss(0.38, 165, 0.18, 0.19)
    } else {
      hiss(0, 1050, 0.085, 0.2)
      hiss(0.07, 310, 0.18, 0.25)
      hiss(0.11, 564, 0.26, 0.063)
    }
  }

  return { start, fx, stop }
}
