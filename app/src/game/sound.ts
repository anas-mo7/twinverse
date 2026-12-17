import { store } from '../state/store'

let ctx: AudioContext | null = null

function audio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function blip(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
  if (!store.get().sound) return
  const a = audio()
  if (!a) return
  const osc = a.createOscillator()
  const g = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, a.currentTime)
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), a.currentTime + dur)
  g.gain.setValueAtTime(0.0001, a.currentTime)
  g.gain.exponentialRampToValueAtTime(gain, a.currentTime + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur)
  osc.connect(g).connect(a.destination)
  osc.start()
  osc.stop(a.currentTime + dur + 0.02)
}

export const sfx = {
  place: () => blip(320, 0.1, 'triangle', 0.05, -90),
  break: () => blip(180, 0.14, 'sawtooth', 0.04, -70),
  jump: () => blip(420, 0.12, 'sine', 0.035, 160),
  message: () => blip(660, 0.12, 'sine', 0.04, 120),
  click: () => blip(520, 0.05, 'square', 0.02),
}
