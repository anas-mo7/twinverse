import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars, Sparkles } from '@react-three/drei'
import { WORLD } from '../config'
import { world } from './worldRuntime'

function makeSkyTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#05030f')
  g.addColorStop(0.32, '#0d0b28')
  g.addColorStop(0.52, '#2a1f52')
  g.addColorStop(0.62, '#6b3f6a')
  g.addColorStop(0.7, '#c26a55')
  g.addColorStop(0.76, '#3a2540')
  g.addColorStop(1, '#06040d')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1024, 512)

  // soft nebula washes
  const neb = (x: number, y: number, r: number, color: string, alpha: number) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, color)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = alpha
    ctx.fillStyle = rg
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.globalAlpha = 1
  }
  neb(260, 190, 240, '#7a5cff', 0.35)
  neb(760, 150, 200, '#ff7ec8', 0.18)
  neb(560, 300, 300, '#3d7fff', 0.16)

  // sun low on the horizon
  const sun = ctx.createRadialGradient(512, 340, 0, 512, 340, 150)
  sun.addColorStop(0, 'rgba(255,236,200,1)')
  sun.addColorStop(0.25, 'rgba(255,190,130,0.85)')
  sun.addColorStop(1, 'rgba(255,140,90,0)')
  ctx.fillStyle = sun
  ctx.fillRect(330, 170, 380, 380)

  const tex = new THREE.CanvasTexture(c)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function Sky() {
  const { scene } = useThree()
  const tex = useMemo(makeSkyTexture, [])
  useEffect(() => {
    scene.background = tex
    scene.environment = tex
    scene.environmentIntensity = 0.55
    scene.fog = new THREE.FogExp2('#160f2c', 0.012)
    return () => {
      scene.background = null
      scene.environment = null
      scene.fog = null
    }
  }, [scene, tex])

  return (
    <>
      <Stars radius={160} depth={70} count={2600} factor={5} saturation={0.4} fade speed={0.4} />
      <Sparkles count={70} scale={[46, 14, 46]} position={[40, 18, 40]} size={2.4} speed={0.25} color="#ffe6b0" opacity={0.7} />
    </>
  )
}

export function Lights() {
  const lanterns = world.data.lanterns
  return (
    <>
      <hemisphereLight args={['#a8bcff', '#33254a', 0.95]} />
      <ambientLight intensity={0.25} color="#8ea0ff" />
      <directionalLight position={[38, 44, 18]} intensity={2.6} color="#ffd9ae" />
      <directionalLight position={[-24, 16, -28]} intensity={0.5} color="#7f8cff" />
      {lanterns.map((l, i) => (
        <pointLight key={i} position={[l.x, l.y, l.z]} intensity={14} distance={11} decay={2} color="#ffb46b" />
      ))}
    </>
  )
}

export function Water() {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 256
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#2b7fb8'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 256
      const y = Math.random() * 256
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,200,255,0.20)' : 'rgba(20,60,110,0.22)'
      ctx.fillRect(x, y, 2 + Math.random() * 8, 1 + Math.random() * 2)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(18, 18)
    tex.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshStandardMaterial({
      map: tex,
      color: '#5fa8d8',
      transparent: true,
      opacity: 0.86,
      roughness: 0.18,
      metalness: 0.35,
    })
  }, [])
  useFrame((_, dt) => {
    if (mat.map) {
      mat.map.offset.x += dt * 0.012
      mat.map.offset.y += dt * 0.006
    }
  })
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position={[WORLD.W / 2, WORLD.seaLevel + 0.85, WORLD.D / 2]} material={mat}>
      <planeGeometry args={[420, 420, 1, 1]} />
    </mesh>
  )
}
