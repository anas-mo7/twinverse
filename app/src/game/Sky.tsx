import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars, Sparkles } from '@react-three/drei'
import { WORLD } from '../config'
import { world } from './worldRuntime'

const HORIZON = '#7a5470'

/** A smooth gradient dome. No texture seam, no horizon band: the colours blend
 *  continuously from zenith to below the waterline. */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#05040f') },
      uMid: { value: new THREE.Color('#171334') },
      uLow: { value: new THREE.Color('#3a2a4e') },
      uHorizon: { value: new THREE.Color(HORIZON) },
      uBottom: { value: new THREE.Color('#0d0a1c') },
      uSunDir: { value: new THREE.Vector3(0.55, 0.12, -0.82).normalize() },
      uSunColor: { value: new THREE.Color('#ffc58f') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uLow, uHorizon, uBottom, uSunColor, uSunDir;
      void main() {
        float h = vDir.y;
        vec3 col = mix(uHorizon, uLow, smoothstep(-0.02, 0.10, h));
        col = mix(col, uMid, smoothstep(0.08, 0.34, h));
        col = mix(col, uTop, smoothstep(0.30, 0.92, h));
        col = mix(uBottom, col, smoothstep(-0.22, -0.02, h));
        float d = max(dot(normalize(vDir), uSunDir), 0.0);
        col += uSunColor * (pow(d, 90.0) * 1.1 + pow(d, 6.0) * 0.14);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

export function Sky() {
  const { scene } = useThree()
  const mat = useMemo(skyMaterial, [])

  useEffect(() => {
    // Only reflections come from a map; the visible sky is the dome above.
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#05040f')
    g.addColorStop(0.45, '#241c44')
    g.addColorStop(0.62, '#7a5470')
    g.addColorStop(1, '#0d0a1c')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 256)
    const tex = new THREE.CanvasTexture(c)
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    scene.environment = tex
    scene.environmentIntensity = 0.6
    scene.background = null
    scene.fog = new THREE.FogExp2(HORIZON, 0.0075)
    return () => {
      scene.environment = null
      scene.fog = null
    }
  }, [scene])

  return (
    <>
      <mesh material={mat} frustumCulled={false} renderOrder={-1}>
        <sphereGeometry args={[420, 32, 24]} />
      </mesh>
      <Stars radius={170} depth={80} count={2400} factor={5} saturation={0.35} fade speed={0.35} />
      <Sparkles count={70} scale={[46, 14, 46]} position={[40, 18, 40]} size={2.4} speed={0.25} color="#ffe6b0" opacity={0.7} />
    </>
  )
}

export function Lights() {
  return (
    <>
      <hemisphereLight args={['#a8bcff', '#33254a', 0.95]} />
      <ambientLight intensity={0.25} color="#8ea0ff" />
      <directionalLight position={[38, 44, 18]} intensity={2.6} color="#ffd9ae" />
      <directionalLight position={[-24, 16, -28]} intensity={0.5} color="#7f8cff" />
    </>
  )
}

/** Faceted crystal lanterns on the posts around the spawn plateau. */
export function Lanterns() {
  const lanterns = world.data.lanterns
  const glow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,236,200,0.9)')
    g.addColorStop(0.35, 'rgba(200,160,255,0.35)')
    g.addColorStop(1, 'rgba(140,100,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])

  return (
    <group>
      {lanterns.map((l, i) => (
        <group key={i} position={[l.x, l.y, l.z]}>
          {[
            { r: 0.13, h: 0.62, pos: [0, 0.06, 0] as const, tilt: 0 },
            { r: 0.09, h: 0.44, pos: [0.17, 0.03, 0.05] as const, tilt: 0.18 },
            { r: 0.075, h: 0.34, pos: [-0.15, 0.02, -0.06] as const, tilt: -0.2 },
            { r: 0.06, h: 0.26, pos: [0.05, 0.02, -0.16] as const, tilt: 0.32 },
          ].map((shard, k) => (
            <group key={k} position={shard.pos} rotation={[shard.tilt, k * 0.9, shard.tilt * 0.6]}>
              <mesh position={[0, shard.h * 0.36, 0]}>
                <cylinderGeometry args={[shard.r * 0.82, shard.r, shard.h * 0.72, 6, 1]} />
                <meshStandardMaterial
                  color="#bda6ff"
                  emissive="#7a45e6"
                  emissiveIntensity={0.85}
                  roughness={0.18}
                  metalness={0.45}
                  flatShading
                />
              </mesh>
              <mesh position={[0, shard.h * 0.72 + shard.h * 0.17, 0]}>
                <coneGeometry args={[shard.r * 0.82, shard.h * 0.34, 6]} />
                <meshStandardMaterial
                  color="#d8c8ff"
                  emissive="#9a6bff"
                  emissiveIntensity={0.9}
                  roughness={0.12}
                  metalness={0.5}
                  flatShading
                />
              </mesh>
            </group>
          ))}
          <sprite scale={[1.8, 1.8, 1]} position={[0, 0.4, 0]}>
            <spriteMaterial map={glow} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          <pointLight position={[0, 0.4, 0]} intensity={11} distance={12} decay={2} color="#ffb46b" />
        </group>
      ))}
    </group>
  )
}

function waveTexture(seed: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#2a6f9c'
  ctx.fillRect(0, 0, 256, 256)
  let s = seed
  const rnd = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  for (let i = 0; i < 240; i++) {
    const y = rnd() * 256
    const w = 30 + rnd() * 120
    const x = rnd() * 256
    const grad = ctx.createLinearGradient(x, y, x + w, y)
    grad.addColorStop(0, 'rgba(120,200,240,0)')
    grad.addColorStop(0.5, `rgba(150,215,245,${0.12 + rnd() * 0.16})`)
    grad.addColorStop(1, 'rgba(120,200,240,0)')
    ctx.fillStyle = grad
    ctx.fillRect(x, y, w, 1 + rnd() * 2)
  }
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 256
    const y = rnd() * 256
    ctx.fillStyle = `rgba(20,60,100,${0.1 + rnd() * 0.16})`
    ctx.beginPath()
    ctx.ellipse(x, y, 6 + rnd() * 22, 1.5 + rnd() * 3, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(26, 26)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function Water() {
  const { map, sparkle } = useMemo(() => {
    const m = waveTexture(7)
    const s = waveTexture(31)
    return { map: m, sparkle: s }
  }, [])

  const base = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map,
        color: '#4f93bd',
        roughness: 0.16,
        metalness: 0.45,
        envMapIntensity: 1.1,
      }),
    [map],
  )

  const sheen = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: sparkle,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [sparkle],
  )

  useFrame((_, dt) => {
    map.offset.x += dt * 0.006
    map.offset.y += dt * 0.003
    sparkle.offset.x -= dt * 0.004
    sparkle.offset.y += dt * 0.007
  })

  const y = WORLD.seaLevel + 0.85
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[WORLD.W / 2, y, WORLD.D / 2]} material={base}>
        <planeGeometry args={[2600, 2600, 1, 1]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[WORLD.W / 2, y + 0.03, WORLD.D / 2]} material={sheen}>
        <planeGeometry args={[2600, 2600, 1, 1]} />
      </mesh>
    </group>
  )
}
