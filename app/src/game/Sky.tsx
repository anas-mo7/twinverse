import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars, Sparkles } from '@react-three/drei'
import { WORLD } from '../config'
import { world } from './worldRuntime'
import { heightAt, surfaceBlock, WATER_Y } from './worldgen'
import { B } from './blocks'
import { DAY_LENGTH, sampleSky, skyPalette } from './dayNight'
import { playerPos } from './playerPos'

/** One clock for the whole world. Starts at dusk so the first look is warm. */
let dayPhase = 0.5

/** Set from a screenshot pass or a debug hook; the cycle carries on from there. */
export function setDayPhase(p: number) {
  dayPhase = ((p % 1) + 1) % 1
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(skyPalette.top) },
      uMid: { value: new THREE.Color(skyPalette.mid) },
      uLow: { value: new THREE.Color(skyPalette.low) },
      uHorizon: { value: new THREE.Color(skyPalette.horizon) },
      uBottom: { value: new THREE.Color(skyPalette.bottom) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.12, -0.82).normalize() },
      uSunColor: { value: new THREE.Color(skyPalette.sun) },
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
        col += uSunColor * (pow(d, 120.0) * 0.9 + pow(d, 3.0) * 0.08);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __tvSky?: unknown }).__tvSky = skyPalette
}

export function Sky() {
  const { scene } = useThree()
  const mat = useMemo(skyMaterial, [])
  const sunDir = useRef(new THREE.Vector3(0.55, 0.12, -0.82).normalize())

  useEffect(() => {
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
    scene.fog = new THREE.FogExp2(skyPalette.fog, 0.0075)
    return () => {
      scene.environment = null
      scene.fog = null
    }
  }, [scene])

  useFrame((_, dt) => {
    dayPhase = (dayPhase + dt / DAY_LENGTH) % 1
    sampleSky(dayPhase, skyPalette)
    const u = mat.uniforms
    ;(u.uTop.value as THREE.Color).set(skyPalette.top)
    ;(u.uMid.value as THREE.Color).set(skyPalette.mid)
    ;(u.uLow.value as THREE.Color).set(skyPalette.low)
    ;(u.uHorizon.value as THREE.Color).set(skyPalette.horizon)
    ;(u.uBottom.value as THREE.Color).set(skyPalette.bottom)
    ;(u.uSunColor.value as THREE.Color).set(skyPalette.sun)
    // the sun swings from east to west across the day
    const angle = (dayPhase - 0.25) * Math.PI * 2
    sunDir.current.set(Math.cos(angle) * 0.9, Math.sin(angle), -0.55).normalize()
    ;(u.uSunDir.value as THREE.Vector3).copy(sunDir.current)
    const fog = scene.fog as THREE.FogExp2 | null
    if (fog) fog.color.set(skyPalette.fog)
  })

  return (
    <>
      <mesh material={mat} frustumCulled={false} renderOrder={-1}>
        <sphereGeometry args={[420, 72, 48]} />
      </mesh>
      <Stars radius={170} depth={80} count={2400} factor={5} saturation={0.35} fade speed={0.35} />
    </>
  )
}

export function Lights() {
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)

  useFrame(() => {
    if (sun.current) {
      const angle = (dayPhase - 0.25) * Math.PI * 2
      sun.current.position.set(Math.cos(angle) * 60, Math.max(4, Math.sin(angle) * 70), -35)
      sun.current.intensity = skyPalette.sunIntensity
      sun.current.color.set(skyPalette.sun)
    }
    if (hemi.current) hemi.current.intensity = skyPalette.hemi
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#a8bcff', '#33254a', 0.95]} />
      <ambientLight intensity={0.42} color="#93a6ff" />
      <directionalLight ref={sun} position={[38, 44, 18]} intensity={2.6} color="#ffd9ae" />
      <directionalLight position={[-24, 16, -28]} intensity={0.7} color="#8f9bff" />
    </>
  )
}

/** Faceted crystal lanterns on the posts around the spawn plateau. */
export function Lanterns() {
  const lights = useRef<THREE.PointLight[]>([])
  const sprites = useRef<THREE.Sprite[]>([])
  const glow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,236,200,0.95)')
    g.addColorStop(0.35, 'rgba(255,190,140,0.4)')
    g.addColorStop(1, 'rgba(255,150,90,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])

  // Posts on solid, dry, walkable ground around the spawn, so they light the
  // way he actually walks instead of floating over the landscape.
  const spots = useMemo(() => {
    const sp = world.spawn
    const out: { x: number; y: number; z: number }[] = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.4
      const rad = 8 + (i % 4) * 4
      const x = Math.round(sp.x + Math.cos(a) * rad)
      const z = Math.round(sp.z + Math.sin(a) * rad)
      const h = heightAt(x, z)
      if (h <= WATER_Y + 2) continue
      // keep the post off a cliff edge, but do not reject ordinary rolling ground
      let worst = 0
      for (let d = 0; d < 4; d++) {
        const aa = (d / 4) * Math.PI * 2
        worst = Math.max(worst, Math.abs(heightAt(x + Math.round(Math.cos(aa) * 2), z + Math.round(Math.sin(aa) * 2)) - h))
      }
      if (worst > 2) continue
      out.push({ x: x + 0.5, y: h + 1, z: z + 0.5 })
    }
    return out
  }, [])

  useFrame(() => {
    lights.current.forEach((l) => l && (l.intensity = 9 * skyPalette.lantern + 0.6))
    sprites.current.forEach((s) => s && (s.material.opacity = 0.22 + skyPalette.lantern * 0.5))
  })

  return (
    <group>
      {spots.map((l, i) => (
        <group key={i} position={[l.x, l.y, l.z]}>
          <mesh position={[0, 0.95, 0]}>
            <cylinderGeometry args={[0.075, 0.1, 1.9, 6]} />
            <meshStandardMaterial color="#3b2b22" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.98, 0]}>
            <boxGeometry args={[0.34, 0.36, 0.34]} />
            <meshStandardMaterial
              color="#ffd9a0"
              emissive="#ffab5e"
              emissiveIntensity={1.6 * (0.5 + skyPalette.lantern * 0.9)}
              roughness={0.4}
            />
          </mesh>
          <sprite ref={(el) => el && (sprites.current[i] = el)} position={[0, 1.98, 0]} scale={[2.4, 2.4, 1]}>
            <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          {i < 4 && (
            <pointLight
              ref={(el) => el && (lights.current[i] = el)}
              position={[0, 2.1, 0]}
              color="#ffb877"
              distance={13}
              decay={1.7}
              intensity={1.4}
            />
          )}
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

/** The sea beyond the loaded chunks: one big plane at the water level that
 *  follows the player, so the horizon reads as water instead of void. */
export function Water() {
  const { map, sparkle } = useMemo(() => ({ map: waveTexture(7), sparkle: waveTexture(31) }), [])
  const group = useRef<THREE.Group>(null)
  const base = useMemo(
    () => new THREE.MeshStandardMaterial({ map, color: '#4f93bd', roughness: 0.16, metalness: 0.45, envMapIntensity: 1.1 }),
    [map],
  )
  const sheen = useMemo(
    () => new THREE.MeshBasicMaterial({ map: sparkle, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }),
    [sparkle],
  )

  useFrame((_, dt) => {
    map.offset.x += dt * 0.006
    map.offset.y += dt * 0.003
    sparkle.offset.x -= dt * 0.004
    sparkle.offset.y += dt * 0.007
    if (group.current) {
      group.current.position.x = playerPos.x
      group.current.position.z = playerPos.z
    }
  })

  const y = WATER_Y + 0.9
  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2} position={[0, y, 0]} material={base}>
        <planeGeometry args={[2600, 2600, 1, 1]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, y + 0.03, 0]} material={sheen}>
        <planeGeometry args={[2600, 2600, 1, 1]} />
      </mesh>
    </group>
  )
}

/** A sheet of falling water with a scrolling streak texture and foam at the foot. */
export function Waterfall() {
  const wf = useMemo(() => {
    const sp = world.spawn
    let best: { x: number; z: number; top: number; bottom: number; angle: number } | null = null
    for (let r = 8; r < 46; r += 2)
      for (let a = 0; a < 32; a++) {
        const ang = (a / 32) * Math.PI * 2
        const x = Math.round(sp.x + Math.cos(ang) * r)
        const z = Math.round(sp.z + Math.sin(ang) * r)
        const top = heightAt(x, z)
        if (top <= WATER_Y + 2) continue
        const bx = Math.round(x + Math.cos(ang) * 2)
        const bz = Math.round(z + Math.sin(ang) * 2)
        const drop = top - heightAt(bx, bz)
        if (drop >= 3 && (!best || drop > top - heightAt(best.x + Math.cos(best.angle) * 2, best.z + Math.sin(best.angle) * 2)))
          best = { x, z, top, bottom: heightAt(bx, bz), angle: ang }
      }
    return best
  }, [])
  const streak = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 256
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, 'rgba(190,230,255,0.85)')
    g.addColorStop(1, 'rgba(255,255,255,0.95)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 256)
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * 64
      const y = Math.random() * 256
      const h = 20 + Math.random() * 90
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(150,205,240,0.7)'
      ctx.lineWidth = 1 + Math.random() * 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y + h)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(1.4, 1.6)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  const foam = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,0.9)')
    g.addColorStop(1, 'rgba(200,235,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])

  useFrame((_, dt) => {
    streak.offset.y -= dt * 0.9
  })

  if (!wf) return null
  const height = Math.max(2, wf.top - wf.bottom)
  const midY = (wf.top + wf.bottom) / 2

  return (
    <group
      position={[wf.x + Math.cos(wf.angle) * 0.9, midY, wf.z + Math.sin(wf.angle) * 0.9]}
      rotation={[0, -wf.angle + Math.PI / 2, 0]}
    >
      <mesh>
        <planeGeometry args={[2.4, height]} />
        <meshStandardMaterial
          map={streak}
          transparent
          opacity={0.82}
          roughness={0.15}
          metalness={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
          color="#cfeaff"
        />
      </mesh>
      <sprite position={[0, -height / 2, 0]} scale={[3.4, 2, 1]}>
        <spriteMaterial map={foam} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  )
}

/** Fireflies that only really show at night. */
export function Fireflies() {
  const group = useRef<THREE.Points>(null)
  const { geometry, material } = useMemo(() => {
    const count = 90
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 6 + Math.random() * 22
      positions[i * 3] = WORLD.W / 2 + Math.cos(a) * r
      positions[i * 3 + 1] = 16.6 + Math.random() * 2.6
      positions[i * 3 + 2] = WORLD.D / 2 + Math.sin(a) * r
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,240,180,1)')
    g.addColorStop(1, 'rgba(255,200,90,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 32, 32)
    const mat = new THREE.PointsMaterial({
      size: 0.55,
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    })
    return { geometry: geo, material: mat }
  }, [])

  useFrame((state) => {
    if (!group.current) return
    material.opacity = 0.15 + skyPalette.lantern * 0.85
    group.current.rotation.y = state.clock.elapsedTime * 0.02
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.5
  })

  return <points ref={group} geometry={geometry} material={material} />
}

/** Boulders built from real rock shapes rather than stacked cubes. */
export function Rocks() {
  const rocks = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; rot: number }[] = []
    let seed = 4242
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const sx = Math.floor(world.spawn.x)
    const sz = Math.floor(world.spawn.z)
    for (let i = 0; i < 200 && out.length < 16; i++) {
      const x = sx + Math.round((rnd() - 0.5) * 90)
      const z = sz + Math.round((rnd() - 0.5) * 90)
      const h = heightAt(x, z)
      if (h <= WATER_Y + 1) continue
      if (surfaceBlock(x, z, h) !== B.grass) continue
      if (out.some((r) => Math.hypot(r.x - x, r.z - z) < 6)) continue
      out.push({ x: x + 0.5, y: h + 1, z: z + 0.5, s: 0.5 + rnd() * 0.7, rot: rnd() * Math.PI })
    }
    return out
  }, [])

  return (
    <group>
      {rocks.map((r, i) => (
        <group key={i} position={[r.x, r.y, r.z]} rotation={[0, r.rot, 0]} scale={[r.s * 1.3, r.s, r.s * 1.15]}>
          <mesh position={[0, 0.18, 0]} rotation={[0.2, 0.4, 0.1]}>
            <icosahedronGeometry args={[0.75, 0]} />
            <meshStandardMaterial color="#8a8f9c" roughness={0.92} metalness={0.04} flatShading />
          </mesh>
          <mesh position={[0.35, 0.1, 0.2]} rotation={[0.4, 0.9, 0.2]}>
            <icosahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#7d838f" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0, 0.5, 0]} scale={[1, 0.35, 1]}>
            <icosahedronGeometry args={[0.62, 0]} />
            <meshStandardMaterial color="#6f8a63" roughness={0.95} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export { Sparkles }
