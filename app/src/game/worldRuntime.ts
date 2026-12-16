import { generateWorld, idx, inBounds, type WorldData } from './terrain'
import { WORLD_SEED } from '../config'

const STORAGE_KEY = 'twinverse.world.v1'

class WorldRuntime {
  data: WorldData = generateWorld(WORLD_SEED)
  edits = new Map<string, number>()
  private listeners = new Set<() => void>()
  private saveTimer: number | null = null

  constructor() {
    this.load()
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit() {
    this.listeners.forEach((l) => l())
  }

  get(x: number, y: number, z: number): number {
    if (!inBounds(x, y, z)) return 0
    return this.data.voxels[idx(x, y, z)]
  }

  set(x: number, y: number, z: number, block: number, persist = true) {
    if (!inBounds(x, y, z)) return
    this.data.voxels[idx(x, y, z)] = block
    this.edits.set(`${x},${y},${z}`, block)
    if (persist) this.scheduleSave()
    this.emit()
  }

  applySnapshot(edits: [number, number, number, number][]) {
    edits.forEach(([x, y, z, b]) => this.set(x, y, z, b, false))
    this.scheduleSave()
    this.emit()
  }

  snapshot(): [number, number, number, number][] {
    return Array.from(this.edits.entries()).map(([k, b]) => {
      const [x, y, z] = k.split(',').map(Number)
      return [x, y, z, b] as [number, number, number, number]
    })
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
      parsed.forEach(([x, y, z, b]) => {
        if (!inBounds(x, y, z)) return
        this.data.voxels[idx(x, y, z)] = b
        this.edits.set(`${x},${y},${z}`, b)
      })
    } catch {
      /* corrupt save: start from the generated island */
    }
  }
}

export const world = new WorldRuntime()
