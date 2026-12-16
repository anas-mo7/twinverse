import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { world } from './worldRuntime'
import { B, BLOCKS, blockGeometry, materialFor } from './blocks'
import { idx, inBounds } from './terrain'
import { WORLD } from '../config'

const { W, D, H } = WORLD

function hash(x: number, y: number, z: number) {
  let h = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791)
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function WorldMesh() {
  const [version, setVersion] = useState(0)
  const group = useRef<THREE.Group>(null)

  useEffect(() => world.subscribe(() => setVersion((v) => v + 1)), [])

  const meshes = useMemo(() => {
    const voxels = world.data.voxels
    const positions = new Map<number, number[]>()
    const at = (x: number, y: number, z: number) => (inBounds(x, y, z) ? voxels[idx(x, y, z)] : 0)

    for (let y = 0; y < H; y++) {
      for (let z = 0; z < D; z++) {
        for (let x = 0; x < W; x++) {
          const id = voxels[idx(x, y, z)]
          if (id === 0) continue
          const def = BLOCKS[id]
          if (!def) continue
          const solid = (n: number) => n !== 0 && !BLOCKS[n]?.glass && !(def.glass && n === id)
          const exposed =
            !solid(at(x + 1, y, z)) ||
            !solid(at(x - 1, y, z)) ||
            !solid(at(x, y + 1, z)) ||
            !solid(at(x, y - 1, z)) ||
            !solid(at(x, y, z + 1)) ||
            !solid(at(x, y, z - 1))
          if (!exposed) continue
          let arr = positions.get(id)
          if (!arr) {
            arr = []
            positions.set(id, arr)
          }
          arr.push(x, y, z)
        }
      }
    }

    const out: THREE.InstancedMesh[] = []
    const m4 = new THREE.Matrix4()
    const color = new THREE.Color()
    positions.forEach((arr, id) => {
      const count = arr.length / 3
      const geo = blockGeometry(id)
      const mesh = new THREE.InstancedMesh(geo, materialFor(id), count)
      mesh.frustumCulled = false
      const def = BLOCKS[id]
      const baseColor = new THREE.Color('#ffffff')
      for (let i = 0; i < count; i++) {
        const x = arr[i * 3]
        const y = arr[i * 3 + 1]
        const z = arr[i * 3 + 2]
        m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5)
        mesh.setMatrixAt(i, m4)
        const j = def.tintJitter ? (hash(x, y, z) - 0.5) * def.tintJitter * 2 : 0
        color.copy(baseColor).offsetHSL(0, 0, j)
        mesh.setColorAt(i, color)
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      out.push(mesh)
    })
    return out
  }, [version])

  useEffect(() => {
    const g = group.current
    if (!g) return
    meshes.forEach((m) => g.add(m))
    return () => {
      meshes.forEach((m) => {
        g.remove(m)
        m.dispose()
      })
    }
  }, [meshes])

  return <group ref={group} />
}

/** Translucent preview cube showing where a block will land. */
export function Ghost({ position }: { position: [number, number, number] | null }) {
  if (!position) return null
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1.02, 1.02, 1.02]} />
        <meshBasicMaterial color="#b7a4ff" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(1.02, 1.02, 1.02)]} />
        <lineBasicMaterial color="#e6dcff" transparent opacity={0.9} />
      </lineSegments>
    </group>
  )
}

export { B }
