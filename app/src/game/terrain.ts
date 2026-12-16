import { B, BLOCKS } from './blocks'
import { WORLD } from '../config'

const { W, D, H, seaLevel } = WORLD

function hash2(x: number, z: number, seed: number) {
  let h = x * 374761393 + z * 668265263 + seed * 144665
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, z: number, seed: number) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const xf = smooth(x - xi)
  const zf = smooth(z - zi)
  const a = hash2(xi, zi, seed)
  const b = hash2(xi + 1, zi, seed)
  const c = hash2(xi, zi + 1, seed)
  const d = hash2(xi + 1, zi + 1, seed)
  return (a * (1 - xf) + b * xf) * (1 - zf) + (c * (1 - xf) + d * xf) * zf
}

function fbm(x: number, z: number, seed: number, octaves = 4) {
  let v = 0
  let amp = 0.5
  let freq = 1
  let total = 0
  for (let i = 0; i < octaves; i++) {
    v += valueNoise(x * freq, z * freq, seed + i * 31) * amp
    total += amp
    amp *= 0.5
    freq *= 2
  }
  return v / total
}

export interface Lantern {
  x: number
  y: number
  z: number
}

export interface WorldData {
  voxels: Uint8Array
  heights: Int16Array
  spawn: { x: number; y: number; z: number }
  lanterns: Lantern[]
}

export const idx = (x: number, y: number, z: number) => (y * D + z) * W + x

export function inBounds(x: number, y: number, z: number) {
  return x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D
}

export function generateWorld(seed: number): WorldData {
  const voxels = new Uint8Array(W * D * H)
  const heights = new Int16Array(W * D)
  const cx = W / 2
  const cz = D / 2
  const islandRadius = 34
  const plateauR = 6.5
  const plateauY = 16

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const dx = (x - cx) / islandRadius
      const dz = (z - cz) / islandRadius
      const dist = Math.min(1, Math.sqrt(dx * dx + dz * dz))
      const ridge = fbm(x * 0.05, z * 0.05, seed)
      const detail = fbm(x * 0.16, z * 0.16, seed + 7)
      // A domed island: highest at the spawn, falling to the sea at the edge.
      const dome = 16.5 - Math.pow(dist, 1.55) * 14.5
      const rough = (ridge - 0.5) * 4.2 + (detail - 0.5) * 1.6
      let h = Math.round(dome + rough * (1 - dist * 0.35))
      const pd = Math.hypot(x - cx, z - cz)
      if (pd < plateauR) {
        const blend = Math.min(1, (plateauR - pd) / 3.4)
        h = Math.round(h * (1 - blend) + plateauY * blend)
      } else if (pd < plateauR + 3) {
        const blend = Math.max(0, 1 - (pd - plateauR) / 3) * 0.5
        h = Math.round(h * (1 - blend) + (plateauY - 1) * blend)
      }
      if (h < 2) h = 2
      if (h > H - 6) h = H - 6
      heights[z * W + x] = h

      const beach = h <= seaLevel + 1
      const snowy = h >= 21
      for (let y = 0; y <= h; y++) {
        let block: number = B.stone
        if (y === h) block = beach ? B.sand : snowy ? B.snow : B.grass
        else if (y > h - 4) block = beach ? B.sand : B.dirt
        if (y === 0) block = B.stone
        voxels[idx(x, y, z)] = block
      }
    }
  }

  // A stone path ring on the plateau, a little crooked so it looks laid by hand.
  const ringR = plateauR - 1.4
  for (let a = 0; a < Math.PI * 2; a += 0.055) {
    const rr = ringR + Math.sin(a * 5) * 0.35
    const x = Math.round(cx + Math.cos(a) * rr)
    const z = Math.round(cz + Math.sin(a) * rr)
    const h = heights[z * W + x]
    if (inBounds(x, h, z)) voxels[idx(x, h, z)] = B.path
  }
  // Two path spokes out of the ring.
  for (let d = 0; d < 9; d++) {
    const x1 = Math.round(cx + d)
    const z1 = Math.round(cz - ringR - d * 0.2)
    const h1 = heights[z1 * W + x1]
    if (inBounds(x1, h1, z1)) voxels[idx(x1, h1, z1)] = B.path
    const x2 = Math.round(cx - ringR - d * 0.2)
    const z2 = Math.round(cz + d)
    const h2 = heights[z2 * W + x2]
    if (inBounds(x2, h2, z2)) voxels[idx(x2, h2, z2)] = B.path
  }

  // Trees: deterministic, spaced out, on grass, away from the spawn plateau.
  let rnd = 1
  const rand = () => {
    rnd = (rnd * 1103515245 + 12345) & 0x7fffffff
    return rnd / 0x7fffffff
  }
  const placed: { x: number; z: number }[] = []
  const species = ['round', 'round', 'pine', 'tall'] as const
  for (let attempt = 0; attempt < 1400 && placed.length < 24; attempt++) {
    const x = 6 + Math.floor(rand() * (W - 12))
    const z = 6 + Math.floor(rand() * (D - 12))
    const h = heights[z * W + x]
    if (h <= seaLevel + 1) continue
    if (voxels[idx(x, h, z)] !== B.grass) continue
    if (Math.hypot(x - cx, z - cz) < plateauR + 3) continue
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 4.6)) continue
    placed.push({ x, z })

    const kind = species[Math.floor(rand() * species.length)]
    if (kind === 'pine') {
      // A spruce: a slim trunk with stacked, shrinking skirts of needles.
      const trunk = 6 + Math.floor(rand() * 3)
      for (let t = 1; t <= trunk; t++) if (inBounds(x, h + t, z)) voxels[idx(x, h + t, z)] = B.log
      for (let level = 0; level < 4; level++) {
        const r = 2.6 - level * 0.55
        const y = h + trunk - 3 + level
        for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++)
          for (let oz = -Math.ceil(r); oz <= Math.ceil(r); oz++) {
            if (Math.hypot(ox, oz) > r) continue
            const tx = x + ox
            const ty = y
            const tz = z + oz
            if (!inBounds(tx, ty, tz)) continue
            if (voxels[idx(tx, ty, tz)] === 0) voxels[idx(tx, ty, tz)] = B.leavesTeal
          }
      }
      if (inBounds(x, h + trunk + 1, z) && voxels[idx(x, h + trunk + 1, z)] === 0) voxels[idx(x, h + trunk + 1, z)] = B.leavesTeal
      continue
    }

    if (kind === 'tall') {
      // A slim pale tree, taller than the rest, with a small crown.
      const trunk = 7 + Math.floor(rand() * 3)
      for (let t = 1; t <= trunk; t++) if (inBounds(x, h + t, z)) voxels[idx(x, h + t, z)] = B.log
      const top = h + trunk
      const r = 1 + Math.floor(rand() * 2)
      for (let ox = -r; ox <= r; ox++)
        for (let oz = -r; oz <= r; oz++)
          for (let oy = -1; oy <= r; oy++) {
            if (Math.hypot(ox, oy * 1.3, oz) > r + 0.3) continue
            const tx = x + ox
            const ty = top + oy
            const tz = z + oz
            if (!inBounds(tx, ty, tz)) continue
            if (voxels[idx(tx, ty, tz)] === 0) voxels[idx(tx, ty, tz)] = B.leavesWarm
          }
      continue
    }

    // A broad round tree, sized by chance so no two match exactly.
    const trunk = 4 + Math.floor(rand() * 3)
    for (let t = 1; t <= trunk; t++) if (inBounds(x, h + t, z)) voxels[idx(x, h + t, z)] = B.log
    // a short collar of wood where the branches meet the trunk
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (rand() > 0.45 && inBounds(x + ox, h + trunk, z + oz) && voxels[idx(x + ox, h + trunk, z + oz)] === 0)
        voxels[idx(x + ox, h + trunk, z + oz)] = B.log
    }
    const top = h + trunk
    const r = 1.7 + rand() * 1.35
    for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++) {
      for (let oz = -Math.ceil(r); oz <= Math.ceil(r); oz++) {
        for (let oy = -1; oy <= Math.ceil(r); oy++) {
          const dd = Math.hypot(ox, oy * 1.35, oz)
          if (dd > r + 0.4) continue
          if (ox === 0 && oz === 0 && oy <= 0) continue
          const tx = x + ox
          const ty = top + oy
          const tz = z + oz
          if (!inBounds(tx, ty, tz)) continue
          if (voxels[idx(tx, ty, tz)] === 0) voxels[idx(tx, ty, tz)] = rand() > 0.72 ? B.leavesWarm : B.leaves
        }
      }
    }
  }

  // Boulders.
  for (let i = 0; i < 10; i++) {
    const x = 8 + Math.floor(rand() * (W - 16))
    const z = 8 + Math.floor(rand() * (D - 16))
    const h = heights[z * W + x]
    if (h <= seaLevel + 1) continue
    if (Math.hypot(x - cx, z - cz) < plateauR + 3) continue
    const size = 1 + Math.floor(rand() * 2)
    for (let ox = -size; ox <= size; ox++)
      for (let oy = 0; oy <= size; oy++)
        for (let oz = -size; oz <= size; oz++) {
          if (Math.hypot(ox, oy * 1.4, oz) > size + 0.2) continue
          const bx = x + ox
          const by = h + oy
          const bz = z + oz
          if (inBounds(bx, by, bz) && voxels[idx(bx, by, bz)] === 0) voxels[idx(bx, by, bz)] = by > h ? B.mossStone : B.stone
        }
  }

  // Lantern posts around the plateau: a log post, a glowing crystal on top.
  const lanterns: Lantern[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3
    const x = Math.round(cx + Math.cos(a) * (plateauR - 0.6))
    const z = Math.round(cz + Math.sin(a) * (plateauR - 0.6))
    const h = heights[z * W + x]
    if (!inBounds(x, h, z)) continue
    voxels[idx(x, h, z)] = B.path
    for (let t = 1; t <= 2; t++) if (inBounds(x, h + t, z)) voxels[idx(x, h + t, z)] = B.log
    lanterns.push({ x: x + 0.5, y: h + 2.55, z: z + 0.5 })
  }

  const spawnY = heights[Math.round(cz) * W + Math.round(cx)] + 1
  return { voxels, heights, spawn: { x: cx + 0.5, y: spawnY + 0.2, z: cz + 0.5 }, lanterns }
}

export function isSolidBlock(id: number) {
  return id !== 0
}

export interface RayHit {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
  block: number
}

/** Amanatides-Woo voxel traversal. Returns the first solid block along the ray. */
export function raycastVoxels(
  voxels: Uint8Array,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist = 9,
  ignore?: (id: number) => boolean,
): RayHit | null {
  let x = Math.floor(ox)
  let y = Math.floor(oy)
  let z = Math.floor(oz)
  const stepX = dx > 0 ? 1 : -1
  const stepY = dy > 0 ? 1 : -1
  const stepZ = dz > 0 ? 1 : -1
  const tDeltaX = Math.abs(1 / (dx || 1e-9))
  const tDeltaY = Math.abs(1 / (dy || 1e-9))
  const tDeltaZ = Math.abs(1 / (dz || 1e-9))
  const boundary = (o: number, s: number) => (s > 0 ? Math.floor(o) + 1 - o : o - Math.floor(o))
  let tMaxX = boundary(ox, stepX) * tDeltaX
  let tMaxY = boundary(oy, stepY) * tDeltaY
  let tMaxZ = boundary(oz, stepZ) * tDeltaZ
  let nx = 0
  let ny = 0
  let nz = 0
  let t = 0
  const solidAt = (bx: number, by: number, bz: number) => {
    if (!inBounds(bx, by, bz)) return 0
    const id = voxels[idx(bx, by, bz)]
    if (id === 0) return 0
    if (ignore && ignore(id)) return 0
    return id
  }
  // starting cell
  const start = solidAt(x, y, z)
  if (start) return { x, y, z, nx: 0, ny: 0, nz: 0, block: start }

  while (t < maxDist) {
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX
      t = tMaxX
      tMaxX += tDeltaX
      nx = -stepX
      ny = 0
      nz = 0
    } else if (tMaxY < tMaxZ) {
      y += stepY
      t = tMaxY
      tMaxY += tDeltaY
      nx = 0
      ny = -stepY
      nz = 0
    } else {
      z += stepZ
      t = tMaxZ
      tMaxZ += tDeltaZ
      nx = 0
      ny = 0
      nz = -stepZ
    }
    if (y < 0 || y >= H) return null
    const id = solidAt(x, y, z)
    if (id) return { x, y, z, nx, ny, nz, block: id }
  }
  return null
}

/** True when the box [x..x+w] etc overlaps any solid voxel. */
export function boxHitsWorld(voxels: Uint8Array, x: number, y: number, z: number, w: number, h: number, d: number) {
  const x0 = Math.floor(x)
  const x1 = Math.floor(x + w)
  const y0 = Math.floor(y)
  const y1 = Math.floor(y + h)
  const z0 = Math.floor(z)
  const z1 = Math.floor(z + d)
  for (let bx = x0; bx <= x1; bx++)
    for (let by = y0; by <= y1; by++)
      for (let bz = z0; bz <= z1; bz++) {
        if (!inBounds(bx, by, bz)) continue
        const id = voxels[idx(bx, by, bz)]
        if (id !== 0 && BLOCKS[id]?.solid) return true
      }
  return false
}
