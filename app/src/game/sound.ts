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

/** Filtered noise: the sound of something actually coming apart. */
function crunch(dur: number, gain: number, cutoff: number) {
  if (!store.get().sound) return
  const a = audio()
  if (!a) return
  const len = Math.max(1, Math.floor(a.sampleRate * dur))
  const buf = a.createBuffer(1, len, a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    const t = i / len
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4)
  }
  const src = a.createBufferSource()
  src.buffer = buf
  const filter = a.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const g = a.createGain()
  g.gain.value = gain
  src.connect(filter).connect(g).connect(a.destination)
  src.start()
}

export const sfx = {
  place: () => blip(320, 0.1, 'triangle', 0.05, -90),
  break: () => {
    crunch(0.2, 0.2, 1500)
    blip(150, 0.12, 'sawtooth', 0.03, -60)
  },
  dig: () => crunch(0.07, 0.07, 900),
  jump: () => blip(420, 0.12, 'sine', 0.035, 160),
  message: () => blip(660, 0.12, 'sine', 0.04, 120),
  click: () => blip(520, 0.05, 'square', 0.02),
}
