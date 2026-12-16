import { preferences } from './preferences.js'
import { effects } from './effects.js'
export function sound(p, button, refresh) {
  const key = 'rv360:' + p.id + ':' + (p.preview ? 'demo' : 'media')
  let voiceKey=key+':'+(p.voice||'silencio')
  let muted = preferences.getItem(key + ':mute') === '1',
    done = preferences.getItem(voiceKey + ':done') === '1'
  let track = p.voice
    ? new Audio(
        p.preview
          ? '/fixtures/prueba.m4a?' + p.id
          : '/lv360/r3/showrooms/' + p.id + '/' + p.voice,
      )
    : null
  const fx = effects(() => !muted)
  function sync() {
    const label = muted
      ? 'Activar sonido'
      : done
        ? 'Repetir voz'
        : track?.paused
          ? 'Activar voz'
          : 'Silenciar'
    button.title = label
    button.setAttribute('aria-label', label)
    button.dataset.mode = muted ? 'off' : done ? 'repeat' : 'on'
    refresh()
  }
  function play() {
    if (!muted && !done && track?.paused && !track.ended)
      track.play().catch(sync)
  }
  function toggle() {
    if(track?.error){
      track.load()
      muted=false
      done=false
      sessionStorage.removeItem(voiceKey+':done')
    } else if (done && !muted && track) {
      done = false
      preferences.removeItem(voiceKey + ':done')
      track.currentTime = 0
    } else if (!muted && track?.paused && !done) {
      play()
      return
    } else muted = !muted
    preferences.setItem(key + ':mute', Number(muted))
    if (track) track.muted = muted
    if (muted) {
      track?.pause()
      fx.stop()
    } else {
      fx.start()
      play()
    }
    sync()
  }
  function assignVoice(voice){
    if(track){
      preferences.setItem(voiceKey+':at',String(track.currentTime))
      track.onpause=track.onended=track.onplay=track.onerror=null
      track.pause()
      track.remove()
    }
    voiceKey=key+':'+(voice||'silencio')
    done=preferences.getItem(voiceKey+':done')==='1'
    track=voice?new Audio('/lv360/r3/showrooms/'+p.id+'/'+voice):null
    prepare()
    sync()
    play()
  }
  prepare()
  function prepare(){
    if(!track)return
    track.loop = false
    track.muted = muted
    track.volume = 0.82
    document.body.append(track)
    const saved = Number(preferences.getItem(voiceKey + ':at'))
    if (!done && saved > 0) track.currentTime = saved
    track.onended = () => {
      done = true
      preferences.setItem(voiceKey + ':done', '1')
      sync()
    }
    track.onplay = track.onpause = sync
    track.onerror=()=>{
      button.title='Reintentar locución'
      button.setAttribute('aria-label',button.title)
    }
  }
  for (const e of ['pointerdown', 'keydown', 'click'])
    document.addEventListener(
      e,
      (event) => {
        if (button.contains(event.target)) return
        fx.start()
        play()
      },
      true,
    )
  window.addEventListener('pagehide', () => {
    if (track) preferences.setItem(voiceKey + ':at', String(track.currentTime))
    track?.pause()
    fx.stop()
  })
  button.onclick = toggle
  sync()
  return {
    get track(){return track},
    assignVoice,
    toggle,
    play,
    fx: fx.fx,
    get audible() {
      return !muted
    },
    get done() {
      return done
    },
  }
}
