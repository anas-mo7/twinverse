import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import type { PlayerConfig } from '../config'

function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  g.addColorStop(0, 'rgba(0,0,0,0.5)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function Character({
  cfg,
  moving,
  movingRef,
}: {
  cfg: PlayerConfig
  moving?: boolean
  movingRef?: React.MutableRefObject<boolean>
}) {
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const t = useRef(0)
  const shadow = useMemo(shadowTexture, [])

  useFrame((_, dt) => {
    const isMoving = movingRef ? movingRef.current : !!moving
    const speed = isMoving ? 1 : 0
    t.current += dt * (isMoving ? 9 : 2)
    const swing = Math.sin(t.current) * 0.62 * speed
    const breathe = Math.sin(t.current * 0.5) * 0.015
    if (legL.current) legL.current.rotation.x = swing
    if (legR.current) legR.current.rotation.x = -swing
    if (armL.current) armL.current.rotation.x = -swing * 0.8
    if (armR.current) armR.current.rotation.x = swing * 0.8
    if (torso.current) {
      torso.current.position.y = 0.02 + Math.abs(Math.sin(t.current)) * 0.05 * speed + breathe
      torso.current.rotation.z = Math.sin(t.current) * 0.03 * speed
    }
  })

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <planeGeometry args={[1.5, 1.5]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>

      <group ref={legL} position={[-0.14, 0.68, 0]}>
        <RoundedBox args={[0.2, 0.7, 0.22]} radius={0.06} smoothness={2} position={[0, -0.34, 0]} castShadow>
          <meshStandardMaterial color={cfg.pants} roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.22, 0.14, 0.3]} radius={0.05} smoothness={2} position={[0, -0.68, 0.05]}>
          <meshStandardMaterial color="#191426" roughness={0.6} />
        </RoundedBox>
      </group>
      <group ref={legR} position={[0.14, 0.68, 0]}>
        <RoundedBox args={[0.2, 0.7, 0.22]} radius={0.06} smoothness={2} position={[0, -0.34, 0]} castShadow>
          <meshStandardMaterial color={cfg.pants} roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.22, 0.14, 0.3]} radius={0.05} smoothness={2} position={[0, -0.68, 0.05]}>
          <meshStandardMaterial color="#191426" roughness={0.6} />
        </RoundedBox>
      </group>

      <group ref={torso} position={[0, 0.02, 0]}>
        <RoundedBox args={[0.58, 0.72, 0.34]} radius={0.12} smoothness={3} position={[0, 1.05, 0]} castShadow>
          <meshStandardMaterial color={cfg.shirt} roughness={0.62} metalness={0.05} />
        </RoundedBox>
        <RoundedBox args={[0.6, 0.16, 0.36]} radius={0.06} smoothness={2} position={[0, 0.72, 0]}>
          <meshStandardMaterial color="#12101f" roughness={0.7} />
        </RoundedBox>

        <group ref={armL} position={[-0.4, 1.34, 0]}>
          <RoundedBox args={[0.17, 0.62, 0.19]} radius={0.07} smoothness={2} position={[0, -0.28, 0]} castShadow>
            <meshStandardMaterial color={cfg.shirt} roughness={0.65} />
          </RoundedBox>
          <RoundedBox args={[0.16, 0.16, 0.16]} radius={0.07} smoothness={2} position={[0, -0.62, 0]}>
            <meshStandardMaterial color={cfg.skin} roughness={0.7} />
          </RoundedBox>
        </group>
        <group ref={armR} position={[0.4, 1.34, 0]}>
          <RoundedBox args={[0.17, 0.62, 0.19]} radius={0.07} smoothness={2} position={[0, -0.28, 0]} castShadow>
            <meshStandardMaterial color={cfg.shirt} roughness={0.65} />
          </RoundedBox>
          <RoundedBox args={[0.16, 0.16, 0.16]} radius={0.07} smoothness={2} position={[0, -0.62, 0]}>
            <meshStandardMaterial color={cfg.skin} roughness={0.7} />
          </RoundedBox>
        </group>

        <group position={[0, 1.62, 0]}>
          <RoundedBox args={[0.46, 0.46, 0.44]} radius={0.14} smoothness={4} castShadow>
            <meshStandardMaterial color={cfg.skin} roughness={0.68} />
          </RoundedBox>
          {/* hair cap + fringe */}
          <RoundedBox args={[0.5, 0.2, 0.48]} radius={0.1} smoothness={3} position={[0, 0.19, -0.01]}>
            <meshStandardMaterial color={cfg.hair} roughness={0.85} />
          </RoundedBox>
          <RoundedBox args={[0.5, 0.16, 0.2]} radius={0.08} smoothness={3} position={[0, 0.08, -0.17]}>
            <meshStandardMaterial color={cfg.hair} roughness={0.85} />
          </RoundedBox>
          {/* eyes with a glint */}
          <mesh position={[-0.11, 0.02, 0.23]}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshStandardMaterial color="#1b1424" roughness={0.25} />
          </mesh>
          <mesh position={[0.11, 0.02, 0.23]}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshStandardMaterial color="#1b1424" roughness={0.25} />
          </mesh>
          <mesh position={[-0.095, 0.04, 0.265]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.125, 0.04, 0.265]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>

      {/* warm rim light so the character separates from the dark sky */}
      <pointLight position={[0, 1.5, -0.7]} intensity={3.2} distance={3.4} decay={2} color="#ffb066" />
    </group>
  )
}
