import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { world } from './worldRuntime'
import { buildChunkGeometry } from './chunkMesh'
import { B, materialFor } from './blocks'
import { CHUNK, RENDER_CHUNKS } from './worldgen'
import { playerPos } from './playerPos'

function disposeGroup(g: THREE.Group) {
  g.children.forEach((c) => {
    const m = c as THREE.Mesh
    m.geometry?.dispose()
  })
  g.clear()
}

function buildGroup(cx: number, cz: number) {
  const { arr } = world.chunkFor(cx * CHUNK + 0.5, cz * CHUNK + 0.5)
  const geoms = buildChunkGeometry(cx, cz, arr, (x, y, z) => world.get(x, y, z))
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

  const rebuild = (key: string) => {
    const g = loaded.current.get(key)
    if (!g || !root.current) return
    const [cx, cz] = key.split(',').map(Number)
    root.current.remove(g)
    disposeGroup(g)
    const fresh = buildGroup(cx, cz)
    loaded.current.set(key, fresh)
    root.current.add(fresh)
  }

  useEffect(() => {
    const off = world.onChunkChange((key) => rebuild(key))
    return () => {
      off()
    }
  }, [])

  useEffect(() => {
    return () => {
      loaded.current.forEach((g) => disposeGroup(g))
      loaded.current.clear()
    }
  }, [])

  useFrame(() => {
    if (!root.current) return
    const cx = Math.floor(playerPos.x / CHUNK)
    const cz = Math.floor(playerPos.z / CHUNK)
    const key = `${cx},${cz}`
    if (key === centre.current) return
    centre.current = key

    const want = new Set<string>()
    for (let dx = -RENDER_CHUNKS; dx <= RENDER_CHUNKS; dx++)
      for (let dz = -RENDER_CHUNKS; dz <= RENDER_CHUNKS; dz++) want.add(`${cx + dx},${cz + dz}`)

    for (const [k, g] of loaded.current) {
      if (want.has(k)) continue
      root.current.remove(g)
      disposeGroup(g)
      loaded.current.delete(k)
      world.dropChunk(k)
    }

    for (const k of want) {
      if (loaded.current.has(k)) continue
      const [ax, az] = k.split(',').map(Number)
      const g = buildGroup(ax, az)
      loaded.current.set(k, g)
      root.current.add(g)
    }
  })

  return <group ref={root} />
}
