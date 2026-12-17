import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { aimState, miningState } from './aimState'
import { crackMaterial, CRACK_STAGES } from './crack'
import { chips, PARTICLE_MAX, stepChips } from './particles'

// ---------------------------------------------------------------------------
// Everything drawn on top of the world for building: the translucent ghost on
// the face he is looking at, the crack overlay while he holds to mine, and the
// chips that fly off a block when it goes.
// ---------------------------------------------------------------------------

function setCrackStage(geo: THREE.BufferGeometry, base: Float32Array, stage: number) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute
  const arr = uv.array as Float32Array
  const w = 1 / CRACK_STAGES
  const off = stage * w
  for (let i = 0; i < uv.count; i++) {
    arr[i * 2] = off + base[i * 2] * w
    arr[i * 2 + 1] = base[i * 2 + 1]
  }
  uv.needsUpdate = true
}

export function MiningOverlay() {
  const ghost = useRef<THREE.Group>(null)
  const ghostFill = useRef<THREE.MeshBasicMaterial>(null)
  const ghostEdge = useRef<THREE.LineBasicMaterial>(null)
  const crack = useRef<THREE.Mesh>(null)
  const crackGeo = useMemo(() => new THREE.BoxGeometry(1.006, 1.006, 1.006), [])
  const crackBase = useMemo(() => Float32Array.from(crackGeo.getAttribute('uv').array as Float32Array), [crackGeo])
  const crackMat = useMemo(() => crackMaterial(), [])
  const stage = useRef(-1)

  useFrame(() => {
    const g = ghost.current
    if (g) {
      const show = aimState.showGhost && !!aimState.target && !(miningState.active && miningState.progress > 0)
      g.visible = show
      if (show && aimState.target) {
        g.position.set(aimState.target.x + 0.5, aimState.target.y + 0.5, aimState.target.z + 0.5)
        const ok = aimState.canPlace
        if (ghostFill.current) {
          ghostFill.current.color.set(ok ? '#b9a5ff' : '#ff6b7a')
          ghostFill.current.opacity = ok ? 0.2 : 0.28
        }
        if (ghostEdge.current) ghostEdge.current.color.set(ok ? '#efe7ff' : '#ffc3c8')
      }
    }

    const c = crack.current
    if (c) {
      const on = miningState.active && miningState.has && miningState.stage >= 0
      c.visible = on
      if (on) {
        c.position.set(miningState.x + 0.5, miningState.y + 0.5, miningState.z + 0.5)
        if (stage.current !== miningState.stage) {
          stage.current = miningState.stage
          setCrackStage(crackGeo, crackBase, miningState.stage)
        }
      } else if (stage.current !== -1) {
        stage.current = -1
      }
    }
  })

  return (
    <>
      <group ref={ghost} visible={false}>
        <mesh renderOrder={3}>
          <boxGeometry args={[1.004, 1.004, 1.004]} />
          <meshBasicMaterial
            ref={ghostFill}
            color="#b9a5ff"
            transparent
            opacity={0.2}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <lineSegments renderOrder={3}>
          <edgesGeometry args={[new THREE.BoxGeometry(1.004, 1.004, 1.004)]} />
          <lineBasicMaterial ref={ghostEdge} color="#efe7ff" transparent opacity={0.95} depthWrite={false} />
        </lineSegments>
      </group>
      <mesh ref={crack} geometry={crackGeo} material={crackMat} visible={false} renderOrder={4} />
    </>
  )
}

const dummy = new THREE.Object3D()
const white = new THREE.Color(1, 1, 1)

export function Chips() {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const ready = useRef(false)
  const idle = useRef(false)

  useFrame((_state, rawDt) => {
    const m = mesh.current
    if (!m) return
    const dt = Math.min(rawDt, 1 / 30)
    // nothing flying and nothing on screen: skip the whole pool
    let any = false
    for (let i = 0; i < PARTICLE_MAX; i++) {
      if (chips[i].alive) {
        any = true
        break
      }
    }
    if (!any && idle.current) return
    idle.current = !any
    stepChips(dt)
    if (!ready.current) {
      for (let i = 0; i < PARTICLE_MAX; i++) m.setColorAt(i, white)
      ready.current = true
    }
    const color = m.instanceColor
    for (let i = 0; i < PARTICLE_MAX; i++) {
      const p = chips[i]
      if (p.alive) {
        const k = p.ttl / p.life
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.rot, p.rot * 0.7, p.rot * 0.35)
        dummy.scale.setScalar(p.size * (0.4 + 0.6 * k))
        if (color) color.setXYZ(i, p.r, p.g, p.b)
      } else {
        dummy.position.set(0, -10000, 0)
        dummy.scale.setScalar(0.0001)
        dummy.rotation.set(0, 0, 0)
        if (color) color.setXYZ(i, 0, 0, 0)
      }
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    if (color) color.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined as unknown as THREE.BufferGeometry, undefined as unknown as THREE.Material, PARTICLE_MAX]}
      frustumCulled={false}
      renderOrder={5}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshLambertMaterial toneMapped={false} />
    </instancedMesh>
  )
}
