import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { world } from './worldRuntime'
import { buildChunkGeometry } from './chunkMesh'
import { B, materialFor } from './blocks'
import { CHUNK, RENDER_CHUNKS } from './worldgen'
import { playerPos } from './playerPos'

/** Chunk work allowed in one frame. A stage that overshoots still finishes, so
 *  progress never stalls; the point is that only one stage runs per frame. */
const BUDGET_MS = 3.2
/** `?sync=1` does every missing chunk in one frame, the old behaviour, so the
 *  stutter can be measured against the fix on the same machine. */
const SYNC = typeof location !== 'undefined' && new URLSearchParams(location.search).has('sync')

interface Perf {
  frames: number[]
  work: number[]
  builds: number
  maxBuild: number
  maxWork: number
  over33: number
  genMax: number
  meshMax: number
}
const perf: Perf = { frames: [], work: [], builds: 0, maxBuild: 0, maxWork: 0, over33: 0, genMax: 0, meshMax: 0 }
;(window as unknown as { __tvPerf?: Perf }).__tvPerf = perf

function disposeGroup(g: THREE.Group) {
  g.children.forEach((c) => {
    const m = c as THREE.Mesh
    m.geometry?.dispose()
  })
  g.clear()
}

function meshGroup(cx: number, cz: number) {
  const arr = world.chunkArr(cx, cz)
  if (!arr) return null
  const top = (arr as unknown as { top?: number }).top ?? 71
  const t = performance.now()
  const geoms = buildChunkGeometry(cx, cz, arr, (x, y, z) => world.get(x, y, z), top)
  const ms = performance.now() - t
  if (ms > perf.meshMax) perf.meshMax = ms
  const group = new THREE.Group()
  const add = (geo: THREE.BufferGeometry | null, mat: THREE.Material, order: number) => {
    if (!geo) return
    const mesh = new THREE.Mesh(geo, mat)
    mesh.renderOrder = order
    mesh.frustumCulled = true
    group.add(mesh)
  }
  add(geoms.base, materialFor(B.grass), 0)
  add(geoms.cutout, materialFor(B.leaves), 1)
  add(geoms.water, materialFor(B.water), 2)
  return group
}

export function Chunks() {
  const root = useRef<THREE.Group>(null)
  const loaded = useRef(new Map<string, THREE.Group>())
  const centre = useRef('')
  const want = useRef<string[]>([])
  const dirty = useRef<string[]>([])

  useEffect(() => {
    const off = world.onChunkChange((key) => {
      if (!dirty.current.includes(key)) dirty.current.push(key)
    })
    return () => {
      off()
      loaded.current.forEach((g) => disposeGroup(g))
      loaded.current.clear()
    }
  }, [])

  useFrame((_state, rawDt) => {
    const g = root.current
    if (!g) return
    const t0 = performance.now()
    perf.frames.push(rawDt * 1000)
    if (rawDt * 1000 > 33) perf.over33++
    if (perf.frames.length > 900) perf.frames.shift()

    const cx = Math.floor(playerPos.x / CHUNK)
    const cz = Math.floor(playerPos.z / CHUNK)
    const key = `${cx},${cz}`
    if (key !== centre.current) {
      centre.current = key
      const list: string[] = []
      for (let dx = -RENDER_CHUNKS; dx <= RENDER_CHUNKS; dx++)
        for (let dz = -RENDER_CHUNKS; dz <= RENDER_CHUNKS; dz++) list.push(`${cx + dx},${cz + dz}`)
      // nearest first: the ground under the player appears before the horizon
      list.sort((a, b) => {
        const [ax, az] = a.split(',').map(Number)
        const [bx, bz] = b.split(',').map(Number)
        return Math.hypot(ax - cx, az - cz) - Math.hypot(bx - cx, bz - cz)
      })
      want.current = list
      const inside = new Set(list)
      for (const [k, grp] of loaded.current) {
        if (inside.has(k)) continue
        g.remove(grp)
        disposeGroup(grp)
        loaded.current.delete(k)
        world.dropChunk(k)
      }
    }

    // One stage per step: an edited chunk re-meshes, a missing chunk is first
    // generated, then meshed. Generation and meshing never share a frame.
    const stage = () => {
      const edit = dirty.current.shift()
      if (edit) {
        const [ax, az] = edit.split(',').map(Number)
        if (!world.hasChunk(ax, az)) {
          world.chunkFor(ax * CHUNK + 0.5, az * CHUNK + 0.5)
          return true
        }
        const old = loaded.current.get(edit)
        if (old) {
          g.remove(old)
          disposeGroup(old)
        }
        const fresh = meshGroup(ax, az)
        if (fresh) {
          loaded.current.set(edit, fresh)
          g.add(fresh)
        }
        perf.builds++
        return true
      }
      for (const k of want.current) {
        if (loaded.current.has(k)) continue
        const [ax, az] = k.split(',').map(Number)
        if (!world.hasChunk(ax, az)) {
          const t = performance.now()
          world.chunkFor(ax * CHUNK + 0.5, az * CHUNK + 0.5)
          const ms = performance.now() - t
          if (ms > perf.genMax) perf.genMax = ms
          return true
        }
        const t = performance.now()
        const grp = meshGroup(ax, az)
        if (grp) {
          loaded.current.set(k, grp)
          g.add(grp)
        }
        const ms = performance.now() - t
        perf.builds++
        if (ms > perf.maxBuild) perf.maxBuild = ms
        return true
      }
      return false
    }

    if (SYNC) {
      while (stage()) {
        /* build everything this frame */
      }
    } else {
      while (performance.now() - t0 < BUDGET_MS && stage()) {
        /* keep going while there is budget left */
      }
    }

    const ms = performance.now() - t0
    if (ms > perf.maxWork) perf.maxWork = ms
    perf.work.push(ms)
    if (perf.work.length > 900) perf.work.shift()
  })

  return <group ref={root} />
}
