import { B } from './blocks'
import { WORLD_SEED } from '../config'

export const H = 72
export const WATER_Y = 13
export const CHUNK = 24
export const RENDER_CHUNKS = 3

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

export function fbm(x: number, z: number, seed: number, octaves = 3) {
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

function naturalHeight(x: number, z: number): number {
  const cont = fbm(x * 0.0042, z * 0.0042, WORLD_SEED, 3)
  const region = fbm(x * 0.013, z * 0.013, WORLD_SEED + 53, 3)
  const hills = fbm(x * 0.038, z * 0.038, WORLD_SEED + 101, 3)
  const detail = fbm(x * 0.1, z * 0.1, WORLD_SEED + 211, 2)

  const land = (cont - 0.44) * 76
  const rise = Math.min(1, Math.max(0, land / 8))
  const peaks = Math.pow(Math.max(0, cont - 0.62) / 0.38, 2) * 14
  const natural =
    WATER_Y +
    land +
    (region - 0.5) * 11 * rise +
    (hills - 0.5) * 3.4 * rise +
    peaks * rise +
    (detail - 0.5) * 1.1
  return natural
}

let flatCache: number | null = null
function flatLevel() {
  if (flatCache === null) flatCache = naturalHeight(0, 0)
  return flatCache
}

function rawHeight(x: number, z: number): number {
  const natural = naturalHeight(x, z)
  // A flat clearing at the middle of the map that blends into the land, so the
  // first look is open ground and the horizon still has hills.
  const flat = flatLevel()
  const d = Math.hypot(x, z)
  const t = Math.min(1, Math.max(0, (d - 7) / 17))
  const blend = t * t * (3 - 2 * t)
  // Rolling ground close to the player: the clearing stays level enough to
  // build on, but small rises and shallow dips start a few steps out instead
  // of a bare plate with the relief pushed to the horizon.
  const roll = (fbm(x * 0.034, z * 0.034, WORLD_SEED + 307, 3) - 0.5) * 3.2
  const tr = Math.min(1, Math.max(0, (d - 10) / 16))
  const rollW = tr * tr * (3 - 2 * tr)
  // High-frequency wobble: without it every height contour runs as a long
  // straight staircase edge, which is what read as a terrace band.
  const grit = (fbm(x * 0.16, z * 0.16, WORLD_SEED + 401, 2) - 0.5) * 1.2
  const tg = Math.min(1, Math.max(0, (d - 6) / 12))
  const gritW = tg * tg * (3 - 2 * tg)
  return flat + (natural - flat) * blend + roll * rollW + grit * gritW
}

/**
 * One continuous height field. The raw field is low-pass filtered so the
 * surface steps one block at a time instead of forming terraces.
 */
const heightCache = new Map<number, number>()

export function heightAt(x: number, z: number): number {
  const exact = Number.isInteger(x) && Number.isInteger(z)
  const key = exact ? (x + 100000) * 200000 + (z + 100000) : 0
  if (exact) {
    const hit = heightCache.get(key)
    if (hit !== undefined) return hit
  }
  // Wider kernel than the block grid: averaging over ~2.4 blocks keeps the
  // slope gentle enough that the rounded surface steps one block at a time
  // instead of stacking into visible terraces.
  const r = 3.2
  const a = rawHeight(x, z)
  const h =
    (a * 3 +
      rawHeight(x + r, z) +
      rawHeight(x - r, z) +
      rawHeight(x, z + r) +
      rawHeight(x, z - r) +
      rawHeight(x + r * 0.7, z + r * 0.7) +
      rawHeight(x - r * 0.7, z + r * 0.7) +
      rawHeight(x + r * 0.7, z - r * 0.7) +
      rawHeight(x - r * 0.7, z - r * 0.7)) /
    10
  const out = Math.max(1, Math.min(H - 10, Math.round(h)))
  if (exact) {
    if (heightCache.size > 300000) heightCache.clear()
    heightCache.set(key, out)
  }
  return out
}

export function surfaceBlock(x: number, z: number, h = heightAt(x, z)) {
  if (h <= WATER_Y + 1) return B.sand
  if (h >= WATER_Y + 26) return B.snow
  return B.grass
}

/** Terrain only. Trees and decorations sit on top of this. */
export function blockAt(x: number, y: number, z: number): number {
  if (y < 0 || y >= H) return 0
  const h = heightAt(x, z)
  if (y <= h) {
    if (y === h) return surfaceBlock(x, z, h)
    if (y > h - 4) return h <= WATER_Y + 1 ? B.sand : B.dirt
    return B.stone
  }
  if (y <= WATER_Y) return B.water
  return 0
}

const TREE_CELL = 7

interface Tree {
  x: number
  z: number
  h: number
  kind: number
}

let spawnCache: { x: number; y: number; z: number } | null = null
export function spawnPoint() {
  if (!spawnCache) spawnCache = findSpawn()
  return spawnCache
}

function treeInCell(cellX: number, cellZ: number): Tree | null {
  if (hash2(cellX, cellZ, WORLD_SEED + 777) > 0.42) return null
  const x = cellX * TREE_CELL + 1 + Math.floor(hash2(cellX, cellZ, WORLD_SEED + 778) * (TREE_CELL - 2))
  const z = cellZ * TREE_CELL + 1 + Math.floor(hash2(cellX, cellZ, WORLD_SEED + 779) * (TREE_CELL - 2))
  const h = heightAt(x, z)
  if (h <= WATER_Y + 2 || h >= WATER_Y + 24) return null
  if (surfaceBlock(x, z, h) !== B.grass) return null
  const sp = spawnPoint()
  if (Math.hypot(x - sp.x, z - sp.z) < 24) return null
  return { x, z, h, kind: hash2(cellX, cellZ, WORLD_SEED + 780) }
}

/** Writes one tree into `set`, skipping anything outside the target chunk. */
function stampTree(t: Tree, ox: number, oz: number, set: (lx: number, y: number, lz: number, id: number) => void) {
  const put = (wx: number, y: number, wz: number, id: number) => {
    const lx = wx - ox
    const lz = wz - oz
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= H) return
    set(lx, y, lz, id)
  }
  const r = t.kind
  if (r > 0.72) {
    // spruce: stacked skirts
    const trunk = 5 + Math.floor(r * 3)
    for (let i = 1; i <= trunk; i++) put(t.x, t.h + i, t.z, B.log)
    let radius = 2.4 + r * 0.6
    let y = t.h + 2
    while (radius > 0.9) {
      const rr = Math.ceil(radius)
      for (let dx = -rr; dx <= rr; dx++)
        for (let dz = -rr; dz <= rr; dz++) {
          if (Math.hypot(dx, dz) > radius) continue
          put(t.x + dx, y, t.z + dz, B.leavesTeal)
        }
      y += 1
      radius -= 0.45
    }
    put(t.x, y, t.z, B.leavesTeal)
    put(t.x, y + 1, t.z, B.leavesTeal)
    return
  }
  const tall = r < 0.2
  const trunk = tall ? 5 + Math.floor(r * 8) : 3 + Math.floor(r * 6)
  for (let i = 1; i <= trunk; i++) put(t.x, t.h + i, t.z, B.log)
  const leaf = r > 0.55 ? B.leavesWarm : B.leaves
  const rx = tall ? 1.9 + r : 2.4 + r * 1.4
  const ry = tall ? 2.8 + r : 2.2 + r * 1.2
  const cy = t.h + trunk + (tall ? 1.2 : 0.6)
  const steps = Math.ceil(Math.max(rx, ry))
  for (let oy = -Math.ceil(ry); oy <= Math.ceil(ry); oy++)
    for (let dx = -steps; dx <= steps; dx++)
      for (let dz = -steps; dz <= steps; dz++) {
        const d = (dx * dx) / (rx * rx) + (oy * oy) / (ry * ry) + (dz * dz) / (rx * rx)
        if (d > 1) continue
        if (Math.abs(dx) + Math.abs(dz) > rx * 1.45) continue
        put(t.x + dx, Math.round(cy + oy), t.z + dz, leaf)
      }
  put(t.x, t.h + trunk, t.z, B.log)
  put(t.x, t.h + trunk + 1, t.z, B.leaves)
}

const FALL_R = 4

/** A spring on a rocky knoll near the spawn: a landmark you can walk to and
 *  see from the clearing, with water actually falling from it. */
export function fallSite() {
  const sp = spawnPoint()
  const x = Math.round(sp.x + 20)
  const z = Math.round(sp.z + 9)
  return { x, z, base: heightAt(x, z) }
}

function stampFall(ox: number, oz: number, set: (wx: number, y: number, wz: number, id: number) => void) {
  const s = fallSite()
  const crest = s.base + 5
  // A rock outcrop with one flat vertical face on the +x side, so the water
  // sheet has something to fall down instead of hanging in the air.
  for (let dx = -3; dx <= 2; dx++)
    for (let dz = -3; dz <= 3; dz++) {
      const wx = s.x + dx
      const wz = s.z + dz
      const ground = heightAt(wx, wz)
      const edge = Math.max(Math.abs(dz) - 2, 0) + Math.max(-dx - 2, 0)
      const h = crest - edge
      for (let y = Math.min(ground, s.base - 1); y <= h; y++) {
        const id = y === h && edge === 0 ? B.grass : B.stone
        set(wx, y, wz, id)
      }
      for (let y = h + 1; y <= s.base + 8; y++) set(wx, y, wz, 0)
    }
  // the spring at the top, and a channel running to the lip
  for (let dx = -2; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) set(s.x + dx, crest + 1, s.z + dz, B.water)
  for (let dz = -1; dz <= 1; dz++) set(s.x + 2, crest, s.z + dz, B.water)
  // the falling column, one block out from the face
  for (let dz = -1; dz <= 1; dz++)
    for (let y = s.base + 1; y <= crest; y++) set(s.x + 3, y, s.z + dz, y === crest ? B.water : 0)
  // a basin cut into the ground at the foot, with a rim that holds the water
  const poolX = s.x + 4
  const poolZ = s.z
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++) {
      const d = Math.hypot(dx, dz) / 3.8
      const wx = poolX + dx
      const wz = poolZ + dz
      const ground = heightAt(wx, wz)
      if (ground > s.base + 3) continue
      if (d > 1) {
        // rim: one block proud so the water sits in a bowl
        if (d < 1.22 && ground <= s.base + 1) {
          for (let y = ground + 1; y <= s.base + 1; y++) set(wx, y, wz, B.sand)
        }
        continue
      }
      const floor = s.base - 2 + Math.round(d * 1.6)
      for (let y = ground; y > floor; y--) if (y > WATER_Y) set(wx, y, wz, 0)
      set(wx, floor, wz, B.sand)
      for (let y = floor + 1; y <= s.base; y++) set(wx, y, wz, B.water)
    }
}

export const chunkIdx = (x: number, y: number, z: number) => (y * CHUNK + z) * CHUNK + x

const ROCK_CELL = 17

interface Rock {
  x: number
  z: number
  h: number
  size: number
}

function rockInCell(cellX: number, cellZ: number): Rock | null {
  if (hash2(cellX, cellZ, WORLD_SEED + 901) > 0.3) return null
  const x = cellX * ROCK_CELL + 2 + Math.floor(hash2(cellX, cellZ, WORLD_SEED + 902) * (ROCK_CELL - 4))
  const z = cellZ * ROCK_CELL + 2 + Math.floor(hash2(cellX, cellZ, WORLD_SEED + 903) * (ROCK_CELL - 4))
  const h = heightAt(x, z)
  if (h <= WATER_Y + 2 || h >= WATER_Y + 22) return null
  if (surfaceBlock(x, z, h) !== B.grass) return null
  const sp = spawnPoint()
  if (Math.hypot(x - sp.x, z - sp.z) < 13) return null
  return { x, z, h, size: 0.3 + hash2(cellX, cellZ, WORLD_SEED + 904) * 0.4 }
}

/** A small stone outcrop, low enough to step over or walk around. */
function stampRock(r: Rock, ox: number, oz: number, set: (lx: number, y: number, lz: number, id: number) => void) {
  const put = (wx: number, y: number, wz: number, id: number) => {
    const lx = wx - ox
    const lz = wz - oz
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= H) return
    set(lx, y, lz, id)
  }
  // A cluster of three or four small rough boulders, half sunk in the grass,
  // instead of one dome that reads as a slab.
  const count = 3 + Math.floor(hash2(r.x, r.z, WORLD_SEED + 905) * 2)
  for (let i = 0; i < count; i++) {
    const a = hash2(r.x + i, r.z, WORLD_SEED + 906) * Math.PI * 2
    const dist = hash2(r.x, r.z + i, WORLD_SEED + 907) * 1.7
    const bx = r.x + Math.round(Math.cos(a) * dist)
    const bz = r.z + Math.round(Math.sin(a) * dist)
    const base = heightAt(bx, bz)
    const rad = 0.75 + hash2(bx, bz, WORLD_SEED + 908) * 0.55
    const height = 1 + Math.round(hash2(bz, bx, WORLD_SEED + 909) * 1.4)
    const reach = Math.ceil(rad)
    for (let dx = -reach; dx <= reach; dx++)
      for (let dz = -reach; dz <= reach; dz++) {
        const jitter = hash2(bx + dx, bz + dz, WORLD_SEED + 910) * 0.35
        const d = Math.hypot(dx, dz) / (rad + jitter)
        if (d > 1) continue
        const top = Math.round(height * Math.sqrt(Math.max(0, 1 - d * d)))
        for (let y = 0; y <= top; y++) put(bx + dx, base + y, bz + dz, B.stone)
      }
  }
}

export function generateChunk(cx: number, cz: number): Uint8Array {
  const out = new Uint8Array(CHUNK * CHUNK * H)
  const ox = cx * CHUNK
  const oz = cz * CHUNK
  let top = 0
  for (let z = 0; z < CHUNK; z++) {
    for (let x = 0; x < CHUNK; x++) {
      const wx = ox + x
      const wz = oz + z
      const h = heightAt(wx, wz)
      if (h > top) top = h
      for (let y = 0; y <= h; y++) {
        let id: number = B.stone
        if (y === h) id = surfaceBlock(wx, wz, h)
        else if (y > h - 4) id = h <= WATER_Y + 1 ? B.sand : B.dirt
        out[chunkIdx(x, y, z)] = id
      }
      for (let y = h + 1; y <= WATER_Y; y++) out[chunkIdx(x, y, z)] = B.water
    }
  }

  const cell0x = Math.floor((ox - 4) / TREE_CELL)
  const cell1x = Math.floor((ox + CHUNK + 4) / TREE_CELL)
  const cell0z = Math.floor((oz - 4) / TREE_CELL)
  const cell1z = Math.floor((oz + CHUNK + 4) / TREE_CELL)
  for (let cellX = cell0x; cellX <= cell1x; cellX++)
    for (let cellZ = cell0z; cellZ <= cell1z; cellZ++) {
      const t = treeInCell(cellX, cellZ)
      if (!t) continue
      stampTree(t, ox, oz, (lx, y, lz, id) => {
        const i = chunkIdx(lx, y, lz)
        if (out[i] === 0 || id !== B.log) out[i] = id
      })
    }

  const r0x = Math.floor((ox - 4) / ROCK_CELL)
  const r1x = Math.floor((ox + CHUNK + 4) / ROCK_CELL)
  const r0z = Math.floor((oz - 4) / ROCK_CELL)
  const r1z = Math.floor((oz + CHUNK + 4) / ROCK_CELL)
  for (let cellX = r0x; cellX <= r1x; cellX++)
    for (let cellZ = r0z; cellZ <= r1z; cellZ++) {
      const r = rockInCell(cellX, cellZ)
      if (!r) continue
      stampRock(r, ox, oz, (lx, y, lz, id) => {
        const i = chunkIdx(lx, y, lz)
        if (out[i] === 0) out[i] = id
      })
    }
  stampFall(ox, oz, (wx, y, wz, id) => {
    const lx = wx - ox
    const lz = wz - oz
    if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= H) return
    out[chunkIdx(lx, y, lz)] = id
  })
  ;(out as unknown as { top: number }).top = Math.min(H - 1, Math.max(top, fallSite().base + 10) + 14)
  return out
}

/** Largest height difference between neighbouring columns in a square around
 *  a point. 1 means the ground never steps more than one block at a time. */
export function maxStepAround(cx: number, cz: number, radius = 40) {
  let worst = 0
  let at = { x: 0, z: 0 }
  for (let x = cx - radius; x <= cx + radius; x++)
    for (let z = cz - radius; z <= cz + radius; z++) {
      const h = heightAt(x, z)
      const d = Math.max(Math.abs(heightAt(x + 1, z) - h), Math.abs(heightAt(x, z + 1) - h))
      if (d > worst) {
        worst = d
        at = { x, z }
      }
    }
  return { worst, at }
}

/** A flat, dry, solid spot close to the middle of the map. */
export function findSpawn() {
  for (let r = 0; r < 90; r += 2) {
    const steps = Math.max(8, Math.round(r * 1.2))
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const x = Math.round(Math.cos(a) * r)
      const z = Math.round(Math.sin(a) * r)
      const h = heightAt(x, z)
      if (h < WATER_Y + 4 || h >= WATER_Y + 20) continue
      let nearWater = false
      for (let a = 0; a < 8; a++) {
        const aa = (a / 8) * Math.PI * 2
        if (heightAt(x + Math.round(Math.cos(aa) * 9), z + Math.round(Math.sin(aa) * 9)) <= WATER_Y + 1) {
          nearWater = true
          break
        }
      }
      if (nearWater) continue
      let flat = true
      for (let dx = -9; dx <= 9 && flat; dx++)
        for (let dz = -9; dz <= 9; dz++) {
          if (Math.abs(heightAt(x + dx, z + dz) - h) > 1) {
            flat = false
            break
          }
        }
      if (!flat) continue
      return { x: x + 0.5, y: h + 1.02, z: z + 0.5 }
    }
  }
  return { x: 0.5, y: WATER_Y + 4, z: 0.5 }
}
