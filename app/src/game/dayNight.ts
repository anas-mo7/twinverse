import * as THREE from 'three'

/** One full day is eight minutes: long enough to feel slow, short enough to notice. */
export const DAY_LENGTH = 480

export interface SkyPalette {
  top: string
  mid: string
  low: string
  horizon: string
  bottom: string
  sun: string
  fog: string
  sunIntensity: number
  hemi: number
  lantern: number
  stars: number
}

interface Key extends SkyPalette {
  at: number
}

const KEYS: Key[] = [
  {
    at: 0,
    top: '#03030c',
    mid: '#0a0a20',
    low: '#141034',
    horizon: '#241d3f',
    bottom: '#08061a',
    sun: '#8ea0ff',
    fog: '#1b1734',
    sunIntensity: 0.35,
    hemi: 0.75,
    lantern: 1.4,
    stars: 1,
  },
  {
    at: 0.22,
    top: '#1b1638',
    mid: '#3b2a55',
    low: '#7b4a63',
    horizon: '#d98a6a',
    bottom: '#241a33',
    sun: '#ffb27a',
    fog: '#8a5f6d',
    sunIntensity: 1.15,
    hemi: 0.95,
    lantern: 0.7,
    stars: 0.5,
  },
  {
    at: 0.5,
    top: '#2f5f9c',
    mid: '#6f9fca',
    low: '#b6d2e6',
    horizon: '#ffeccd',
    bottom: '#2a3a4a',
    sun: '#fff6e0',
    fog: '#c3d6e4',
    sunIntensity: 2.1,
    hemi: 1.55,
    lantern: 0.12,
    stars: 0,
  },
  {
    at: 0.78,
    top: '#0a0a24',
    mid: '#2a1c47',
    low: '#6b3f63',
    horizon: '#e88a63',
    bottom: '#1b1430',
    sun: '#ff9d63',
    fog: '#6b4a5e',
    sunIntensity: 0.95,
    hemi: 0.9,
    lantern: 0.8,
    stars: 0.45,
  },
  {
    at: 1,
    top: '#03030c',
    mid: '#0a0a20',
    low: '#141034',
    horizon: '#241d3f',
    bottom: '#08061a',
    sun: '#8ea0ff',
    fog: '#1b1734',
    sunIntensity: 0.18,
    hemi: 0.3,
    lantern: 1.4,
    stars: 1,
  },
]

const cA = new THREE.Color()
const cB = new THREE.Color()

function lerpColor(a: string, b: string, t: number, out: THREE.Color) {
  cA.set(a)
  cB.set(b)
  return out.copy(cA).lerp(cB, t)
}

export function sampleSky(phase: number, out: SkyPalette) {
  const p = ((phase % 1) + 1) % 1
  let i = 0
  while (i < KEYS.length - 1 && KEYS[i + 1].at < p) i++
  const a = KEYS[i]
  const b = KEYS[Math.min(i + 1, KEYS.length - 1)]
  const span = b.at - a.at || 1
  const t = THREE.MathUtils.clamp((p - a.at) / span, 0, 1)
  const tmp = new THREE.Color()
  out.top = '#' + lerpColor(a.top, b.top, t, tmp).getHexString()
  out.mid = '#' + lerpColor(a.mid, b.mid, t, tmp).getHexString()
  out.low = '#' + lerpColor(a.low, b.low, t, tmp).getHexString()
  out.horizon = '#' + lerpColor(a.horizon, b.horizon, t, tmp).getHexString()
  out.bottom = '#' + lerpColor(a.bottom, b.bottom, t, tmp).getHexString()
  out.sun = '#' + lerpColor(a.sun, b.sun, t, tmp).getHexString()
  out.fog = '#' + lerpColor(a.fog, b.fog, t, tmp).getHexString()
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t)
  out.hemi = THREE.MathUtils.lerp(a.hemi, b.hemi, t)
  out.lantern = THREE.MathUtils.lerp(a.lantern, b.lantern, t)
  out.stars = THREE.MathUtils.lerp(a.stars, b.stars, t)
  return out
}

export const skyPalette: SkyPalette = {
  top: '#05040f',
  mid: '#171334',
  low: '#3a2a4e',
  horizon: '#7a5470',
  bottom: '#0d0a1c',
  sun: '#ffc58f',
  fog: '#7a5470',
  sunIntensity: 2.6,
  hemi: 0.95,
  lantern: 0.6,
  stars: 0.4,
}

/** Minutes since midnight for the current phase, for a clock in the HUD. */
export function clockLabel(phase: number) {
  const total = Math.round(((phase % 1) + 1) % 1 * 24 * 60)
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
