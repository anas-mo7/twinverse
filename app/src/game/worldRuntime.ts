import { BLOCKS } from './blocks'
import { blockAt, spawnPoint, generateChunk, chunkIdx, CHUNK, H, maxStepAround, heightAt } from './worldgen'

const STORAGE_KEY = 'twinverse.world.v2'

class WorldRuntime {
  spawn = spawnPoint()
  edits = new Map<string, number>()
  chunks = new Map<string, Uint8Array>()
  private listeners = new Set<() => void>()
  private chunkListeners = new Set<(key: string) => void>()
  private saveTimer: number | null = null

  constructor() {
    this.load()
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  onChunkChange = (fn: (key: string) => void) => {
    this.chunkListeners.add(fn)
    return () => {
      this.chunkListeners.delete(fn)
    }
  }

  private notify(key: string) {
    this.chunkListeners.forEach((l) => l(key))
  }

  private emit(key: string) {
    this.notify(key)
    this.listeners.forEach((l) => l())
  }

  chunkFor(x: number, z: number) {
    const cx = Math.floor(x / CHUNK)
    const cz = Math.floor(z / CHUNK)
    const key = `${cx},${cz}`
    let arr = this.chunks.get(key)
    if (!arr) {
      arr = generateChunk(cx, cz)
      this.chunks.set(key, arr)
      this.byNum.set(this.numKey(cx, cz), arr)
      this.applyEditsToChunk(key, cx, cz, arr)
    }
    return { key, cx, cz, arr }
  }

  private applyEditsToChunk(key: string, cx: number, cz: number, arr: Uint8Array) {
    if (this.edits.size === 0) return
    const ox = cx * CHUNK
    const oz = cz * CHUNK
    for (const [k, b] of this.edits) {
      const [x, y, z] = k.split(',').map(Number)
      if (x < ox || x >= ox + CHUNK || z < oz || z >= oz + CHUNK) continue
      if (y < 0 || y >= H) continue
      arr[chunkIdx(x - ox, y, z - oz)] = b
    }
  }

  chunkArr(cx: number, cz: number) {
    return this.byNum.get(this.numKey(cx, cz)) ?? null
  }

  hasChunk(cx: number, cz: number) {
    return this.byNum.has(this.numKey(cx, cz))
  }

  dropChunk(key: string) {
    const [cx, cz] = key.split(',').map(Number)
    this.chunks.delete(key)
    this.byNum.delete(this.numKey(cx, cz))
  }

  /** Chunk arrays by numeric key, so per-face lookups allocate nothing. */
  private byNum = new Map<number, Uint8Array>()

  private numKey(cx: number, cz: number) {
    return (cx + 8192) * 16384 + (cz + 8192)
  }

  get(x: number, y: number, z: number): number {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const zi = Math.floor(z)
    if (yi < 0 || yi >= H) return 0
    if (this.edits.size !== 0) {
      const edit = this.edits.get(`${xi},${yi},${zi}`)
      if (edit !== undefined) return edit
    }
    const cx = Math.floor(xi / CHUNK)
    const cz = Math.floor(zi / CHUNK)
    const arr = this.byNum.get(this.numKey(cx, cz))
    if (arr) return arr[chunkIdx(xi - cx * CHUNK, yi, zi - cz * CHUNK)]
    return blockAt(xi, yi, zi)
  }

  set(x: number, y: number, z: number, block: number, persist = true) {
    if (y < 0 || y >= H) return
    this.edits.set(`${x},${y},${z}`, block)
    const cx = Math.floor(x / CHUNK)
    const cz = Math.floor(z / CHUNK)
    const key = `${cx},${cz}`
    const arr = this.chunks.get(key)
    if (arr) arr[chunkIdx(x - cx * CHUNK, y, z - cz * CHUNK)] = block
    if (persist) this.scheduleSave()
    this.emit(key)
    // an edit on a chunk border changes the neighbour's face culling too
    const lx = x - cx * CHUNK
    const lz = z - cz * CHUNK
    if (lx === 0) this.notify(`${cx - 1},${cz}`)
    if (lx === CHUNK - 1) this.notify(`${cx + 1},${cz}`)
    if (lz === 0) this.notify(`${cx},${cz - 1}`)
    if (lz === CHUNK - 1) this.notify(`${cx},${cz + 1}`)
  }

  applySnapshot(edits: [number, number, number, number][]) {
    edits.forEach(([x, y, z, b]) => this.set(x, y, z, b, false))
    this.scheduleSave()
  }

  snapshot(): [number, number, number, number][] {
    return Array.from(this.edits.entries()).map(([k, b]) => {
      const [x, y, z] = k.split(',').map(Number)
      return [x, y, z, b] as [number, number, number, number]
    })
  }

  /** Blocks the aim ray can hit: anything you can see and break, water aside. */
  targetableAt(x: number, y: number, z: number) {
    const b = this.get(x, y, z)
    if (b === 0) return false
    const def = BLOCKS[b]
    return !!def && !def.water
  }

  solidAt(x: number, y: number, z: number) {
    const b = this.get(x, y, z)
    if (b === 0) return false
    const def = BLOCKS[b]
    return !def?.water && !def?.glass
  }

  /** True when an axis-aligned box overlaps any solid block. */
  boxHits(x: number, y: number, z: number, w: number, h: number, d: number) {
    const x0 = Math.floor(x)
    const x1 = Math.floor(x + w)
    const y0 = Math.floor(y)
    const y1 = Math.floor(y + h)
    const z0 = Math.floor(z)
    const z1 = Math.floor(z + d)
    for (let yy = y0; yy <= y1; yy++)
      for (let zz = z0; zz <= z1; zz++)
        for (let xx = x0; xx <= x1; xx++) if (this.solidAt(xx, yy, zz)) return true
    return false
  }

  raycast(o: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, maxDist = 16) {
    const step = 0.04
    let px = o.x
    let py = o.y
    let pz = o.z
    let last: { x: number; y: number; z: number } | null = null
    for (let t = 0; t < maxDist; t += step) {
      px = o.x + dir.x * t
      py = o.y + dir.y * t
      pz = o.z + dir.z * t
      const bx = Math.floor(px)
      const by = Math.floor(py)
      const bz = Math.floor(pz)
      if (this.solidAt(bx, by, bz)) {
        return { x: bx, y: by, z: bz, nx: last ? last.x : 0, ny: last ? last.y : 1, nz: last ? last.z : 0, dist: t }
      }
      last = { x: bx, y: by, z: bz }
    }
    return null
  }

  private scheduleSave() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot()))
      } catch {
        /* storage full or blocked: the world still lives in memory */
      }
    }, 500)
  }

  private load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as [number, number, number, number][]
      if (!Array.isArray(parsed)) return
      parsed.forEach(([x, y, z, b]) => this.edits.set(`${x},${y},${z}`, b))
    } catch {
      /* corrupt save: start from the generated land */
    }
  }
}

export const world = new WorldRuntime()
;(window as unknown as { __tvWorld?: WorldRuntime }).__tvWorld = world

// exposed for the screenshot and terrain checks
;(window as unknown as { __tvHeight?: (x: number, z: number) => number }).__tvHeight = heightAt
;(window as unknown as { __tvDiag?: () => unknown }).__tvDiag = () => {
  const sp = world.spawn
  const s = maxStepAround(Math.round(sp.x), Math.round(sp.z), 40)
  return { spawn: sp, worstStep: s.worst, at: s.at, heightAtSpawn: heightAt(sp.x, sp.z) }
}
