import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { world } from './worldRuntime'
import { heightAt, WATER_Y } from './worldgen'

interface Critter {
  kind: 0 | 1
  home: THREE.Vector3
  pos: THREE.Vector3
  target: THREE.Vector3
  wait: number
  speed: number
  phase: number
}

/** A handful of small animals grazing around the spawn: they wander between
 *  nearby spots, pause, and turn to face where they are going. */
export function Animals() {
  const group = useRef<THREE.Group>(null)

  const critters = useMemo<Critter[]>(() => {
    const sp = world.spawn
    const out: Critter[] = []
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.7
      const r = 12 + (i % 3) * 6
      const x = Math.round(sp.x + Math.cos(a) * r)
      const z = Math.round(sp.z + Math.sin(a) * r)
      const h = heightAt(x, z)
      if (h <= WATER_Y + 2) continue
      const p = new THREE.Vector3(x + 0.5, h + 1, z + 0.5)
      out.push({
        kind: (i % 2) as 0 | 1,
        home: p.clone(),
        pos: p.clone(),
        target: p.clone(),
        wait: (i % 5) * 0.7,
        speed: 1.1 + (i % 3) * 0.25,
        phase: i * 1.7,
      })
    }
    return out
  }, [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const g = group.current
    if (!g) return
    critters.forEach((c, i) => {
      const node = g.children[i] as THREE.Group | undefined
      if (!node) return
      if (c.wait > 0) {
        c.wait -= dt
      } else {
        const dx = c.target.x - c.pos.x
        const dz = c.target.z - c.pos.z
        const d = Math.hypot(dx, dz)
        if (d < 0.35) {
          // pick a new spot near home, on dry ground
          for (let t = 0; t < 6; t++) {
            const ang = Math.random() * Math.PI * 2
            const rad = 3 + Math.random() * 7
            const tx = Math.round(c.home.x + Math.cos(ang) * rad)
            const tz = Math.round(c.home.z + Math.sin(ang) * rad)
            const th = heightAt(tx, tz)
            if (th > WATER_Y + 2 && Math.abs(th - c.home.y) < 4) {
              c.target.set(tx + 0.5, th + 1, tz + 0.5)
              break
            }
          }
          c.wait = 1.2 + Math.random() * 3.5
        } else {
          const step = Math.min(d, c.speed * dt)
          c.pos.x += (dx / d) * step
          c.pos.z += (dz / d) * step
          const th = heightAt(Math.round(c.pos.x), Math.round(c.pos.z))
          c.pos.y += (th + 1 - c.pos.y) * Math.min(1, dt * 8)
          node.rotation.y = Math.atan2(dx, dz)
          c.phase += dt * 6
        }
      }
      node.position.copy(c.pos)
      node.position.y += Math.abs(Math.sin(c.phase)) * 0.05
    })
  })

  return (
    <group ref={group}>
      {critters.map((c, i) => (
        <group key={i}>
          {c.kind === 0 ? (
            <>
              <mesh position={[0, 0.62, 0]} castShadow>
                <boxGeometry args={[0.62, 0.62, 1.05]} />
                <meshStandardMaterial color="#efe7d6" roughness={0.95} flatShading />
              </mesh>
              <mesh position={[0, 0.72, 0.62]}>
                <boxGeometry args={[0.36, 0.4, 0.42]} />
                <meshStandardMaterial color="#e2d7c2" roughness={0.95} flatShading />
              </mesh>
              <mesh position={[0, 1.02, 0.66]}>
                <boxGeometry args={[0.42, 0.16, 0.3]} />
                <meshStandardMaterial color="#8d7a63" roughness={0.9} flatShading />
              </mesh>
              {[-0.2, 0.2].map((x, k) => (
                <mesh key={k} position={[x, 0.24, -0.32]}>
                  <boxGeometry args={[0.16, 0.5, 0.16]} />
                  <meshStandardMaterial color="#cfc4ad" roughness={0.95} flatShading />
                </mesh>
              ))}
              {[-0.2, 0.2].map((x, k) => (
                <mesh key={`f${k}`} position={[x, 0.24, 0.34]}>
                  <boxGeometry args={[0.16, 0.5, 0.16]} />
                  <meshStandardMaterial color="#cfc4ad" roughness={0.95} flatShading />
                </mesh>
              ))}
            </>
          ) : (
            <>
              <mesh position={[0, 0.55, 0]}>
                <boxGeometry args={[0.5, 0.5, 0.9]} />
                <meshStandardMaterial color="#8a6a4a" roughness={0.95} flatShading />
              </mesh>
              <mesh position={[0, 0.62, 0.55]}>
                <boxGeometry args={[0.3, 0.34, 0.36]} />
                <meshStandardMaterial color="#7a5c40" roughness={0.95} flatShading />
              </mesh>
              <mesh position={[0.14, 0.82, 0.5]} rotation={[0, 0, -0.4]}>
                <boxGeometry args={[0.06, 0.3, 0.06]} />
                <meshStandardMaterial color="#d8cbb2" roughness={0.9} flatShading />
              </mesh>
              <mesh position={[-0.14, 0.82, 0.5]} rotation={[0, 0, 0.4]}>
                <boxGeometry args={[0.06, 0.3, 0.06]} />
                <meshStandardMaterial color="#d8cbb2" roughness={0.9} flatShading />
              </mesh>
              {[-0.16, 0.16].map((x, k) => (
                <mesh key={k} position={[x, 0.2, -0.26]}>
                  <boxGeometry args={[0.14, 0.42, 0.14]} />
                  <meshStandardMaterial color="#6f543a" roughness={0.95} flatShading />
                </mesh>
              ))}
              {[-0.16, 0.16].map((x, k) => (
                <mesh key={`f${k}`} position={[x, 0.2, 0.28]}>
                  <boxGeometry args={[0.14, 0.42, 0.14]} />
                  <meshStandardMaterial color="#6f543a" roughness={0.95} flatShading />
                </mesh>
              ))}
            </>
          )}
        </group>
      ))}
    </group>
  )
}
