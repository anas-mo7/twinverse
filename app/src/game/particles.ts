import * as THREE from 'three'
import { blockColor } from './blocks'

// ---------------------------------------------------------------------------
// Block chips. A fixed pool of little cubes, written by the miner and drawn by
// one instanced mesh, so a burst never allocates during play.
// ---------------------------------------------------------------------------

export const PARTICLE_MAX = 240

export interface Chip {
  alive: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  ttl: number
  life: number
  size: number
  rot: number
  spin: number
  r: number
  g: number
  b: number
}

export const chips: Chip[] = []
for (let i = 0; i < PARTICLE_MAX; i++) {
  chips.push({
    alive: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ttl: 0,
    life: 1,
    size: 0.1,
    rot: 0,
    spin: 0,
    r: 1,
    g: 1,
    b: 1,
  })
}

let cursor = 0
const tint = new THREE.Color()

export interface BurstOpts {
  speed?: number
  size?: number
  ttl?: number
  spread?: number
}

/** Throws `count` chips out of a block, coloured from its own texture colour. */
export function burst(x: number, y: number, z: number, blockId: number, count: number, opts: BurstOpts = {}) {
  const speed = opts.speed ?? 3
  const size = opts.size ?? 0.13
  const ttl = opts.ttl ?? 0.75
  const spread = opts.spread ?? 0.34
  tint.set(blockColor(blockId))
  const baseHsl = { h: 0, s: 0, l: 0 }
  tint.getHSL(baseHsl)
  for (let i = 0; i < count; i++) {
    const p = chips[cursor++ % PARTICLE_MAX]
    const a = Math.random() * Math.PI * 2
    const up = Math.random()
    const r = Math.random()
    p.alive = true
    p.x = x + (Math.random() - 0.5) * spread * 2
    p.y = y + (Math.random() - 0.5) * spread * 2
    p.z = z + (Math.random() - 0.5) * spread * 2
    p.vx = Math.cos(a) * speed * (0.35 + r * 0.9)
    p.vz = Math.sin(a) * speed * (0.35 + r * 0.9)
    p.vy = speed * (0.45 + up * 0.85)
    p.life = ttl * (0.7 + Math.random() * 0.6)
    p.ttl = p.life
    p.size = size * (0.6 + Math.random() * 0.9)
    p.rot = Math.random() * Math.PI * 2
    p.spin = (Math.random() - 0.5) * 9
    tint.setHSL(
      baseHsl.h + (Math.random() - 0.5) * 0.02,
      Math.min(1, baseHsl.s * (0.9 + Math.random() * 0.25)),
      Math.min(1, Math.max(0.05, baseHsl.l + (Math.random() - 0.5) * 0.14)),
    )
    p.r = tint.r
    p.g = tint.g
    p.b = tint.b
  }
}

const GRAVITY = 19

export function stepChips(dt: number) {
  for (let i = 0; i < PARTICLE_MAX; i++) {
    const p = chips[i]
    if (!p.alive) continue
    p.ttl -= dt
    if (p.ttl <= 0) {
      p.alive = false
      continue
    }
    p.vy -= GRAVITY * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    p.rot += p.spin * dt
    p.vx *= 1 - 1.6 * dt
    p.vz *= 1 - 1.6 * dt
  }
}

export function clearChips() {
  for (let i = 0; i < PARTICLE_MAX; i++) chips[i].alive = false
}
