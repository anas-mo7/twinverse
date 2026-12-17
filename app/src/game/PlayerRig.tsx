import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Character } from './Character'
import { world } from './worldRuntime'
import { controls } from './controls'
import { playerPos } from './playerPos'
import { heightAt, WATER_Y } from './worldgen'
import { water } from './water'
import { BLOCKS, B } from './blocks'
import { net, type PeerState } from '../net/net'
import { sfx } from './sound'
import { store, useStore } from '../state/store'
import { PLAYERS, type PlayerConfig } from '../config'

const PLAYER_W = 0.6
const PLAYER_H = 1.78
const SPEED = 4.6
const RUN = 6.8
const GRAVITY = 27
const JUMP = 8.8
const SWIM = 2.6
const BREATH_SECONDS = 16

interface Phys {
  pos: THREE.Vector3
  vel: THREE.Vector3
  onGround: boolean
  facing: number
}

export function LocalPlayer({ cfg }: { cfg: PlayerConfig }) {
  const root = useRef<THREE.Group>(null)
  const ghost = useRef<THREE.Group>(null)
  const { camera, gl } = useThree()
  const moving = useRef(false)
  const aim = useRef(new THREE.Vector2(0, 0))
  const ghostAt = useRef<THREE.Vector3 | null>(null)
  const mode = useStore((s) => s.mode)
  const block = useStore((s) => s.block)

  // Face the camera down the flattest way out of the spawn, so the first
  // thing he sees is open ground rather than a cliff edge.
  useEffect(() => {
    const h = heightAt(world.spawn.x, world.spawn.z)
    let bestYaw = controls.cam.yaw
    let bestScore = Infinity
    for (let i = 0; i < 24; i++) {
      const yaw = (i / 24) * Math.PI * 2
      let score = 0
      for (let d = 4; d <= 16; d += 4) {
        const fx = world.spawn.x + Math.sin(yaw) * d
        const fz = world.spawn.z + Math.cos(yaw) * d
        const bx = world.spawn.x - Math.sin(yaw) * d
        const bz = world.spawn.z - Math.cos(yaw) * d
        score += Math.abs(heightAt(fx, fz) - h) * 1.5 + Math.abs(heightAt(bx, bz) - h) * 2
      }
      if (score < bestScore) {
        bestScore = score
        bestYaw = yaw
      }
    }
    controls.cam.yaw = bestYaw
  }, [])

  const phys = useMemo<Phys>(
    () => ({
      pos: new THREE.Vector3(world.spawn.x, world.spawn.y, world.spawn.z),
      vel: new THREE.Vector3(),
      onGround: false,
      facing: Math.PI,
    }),
    [],
  )

  // ---------------------------------------------------------------- input
  useEffect(() => {
    const el = gl.domElement
    const pointers = new Map<number, { x: number; y: number }>()
    let start = { x: 0, y: 0 }
    let moved = 0
    let pinchDist = 0

    const ndc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }

    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      start = { x: e.clientX, y: e.clientY }
      moved = 0
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values())
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }

    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      p.x = e.clientX
      p.y = e.clientY
      moved += Math.abs(dx) + Math.abs(dy)
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values())
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinchDist > 0) {
          controls.cam.dist = THREE.MathUtils.clamp(controls.cam.dist * (pinchDist / d), 4, 16)
        }
        pinchDist = d
        return
      }
      const sens = store.get().sens
      controls.cam.yaw -= dx * 0.0075 * sens
      controls.cam.pitch = THREE.MathUtils.clamp(controls.cam.pitch + dy * 0.0062 * sens, 0.04, 1.15)
      aim.current.copy(ndc(e))
    }

    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (moved < 12) {
        aim.current.copy(ndc(e))
        controls.tap = { x: aim.current.x, y: aim.current.y, mode: store.get().mode }
      }
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [gl])

  // ---------------------------------------------------------------- keys
  useEffect(() => {
    const keys = new Set<string>()
    const kd = (e: KeyboardEvent) => {
      keys.add(e.code)
      if (e.code === 'Space') controls.jump = true
    }
    const ku = (e: KeyboardEvent) => keys.delete(e.code)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    const id = window.setInterval(() => {
      let x = 0
      let z = 0
      if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1
      if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1
      if (x || z) {
        controls.move.x = x
        controls.move.z = z
      } else if (!('ontouchstart' in window)) {
        controls.move.x = 0
        controls.move.z = 0
      }
    }, 60)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.clearInterval(id)
    }
  }, [])

  // -------------------------------------------------------------- network
  useEffect(() => {
    const id = window.setInterval(() => {
      net.sendState(phys.pos.x, phys.pos.y, phys.pos.z, phys.facing, moving.current)
    }, 110)
    return () => window.clearInterval(id)
  }, [phys])

  type Hit = { x: number; y: number; z: number; nx: number; ny: number; nz: number; dist: number } | null
  const rayHit = useMemo(() => ({ hit: null as Hit }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 24)

    // ---- movement (camera relative)
    const yaw = controls.cam.yaw
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const dir = new THREE.Vector3()
    dir.addScaledVector(fwd, controls.move.z)
    dir.addScaledVector(right, controls.move.x)
    if (dir.lengthSq() > 1) dir.normalize()
    // ---- water: feet in water means swimming. Head submersion is measured
    // against the water surface with a margin, so the breath bar cannot
    // flicker when his head sits on the boundary.
    const swimming = world.get(phys.pos.x, phys.pos.y + 0.25, phys.pos.z) === B.water
    const surfaceY = WATER_Y + 1
    const headY = phys.pos.y + 1.6
    water.submerged = swimming
    if (!swimming) water.headUnder = false
    else if (water.headUnder) {
      if (headY > surfaceY + 0.05) water.headUnder = false
    } else if (headY < surfaceY - 0.15) water.headUnder = true
    const headUnder = water.headUnder

    // Water slows him on entry and stops him when he lets go; no skating in.
    const speed = swimming ? SWIM : controls.move.sprint ? RUN : SPEED
    const accel = swimming ? 10 : 26
    const k = Math.min(1, accel * dt)
    phys.vel.x += (dir.x * speed - phys.vel.x) * k
    phys.vel.z += (dir.z * speed - phys.vel.z) * k
    moving.current = dir.lengthSq() > 0.02
    const diving = moving.current && controls.cam.pitch > 0.5

    if (moving.current) {
      const target = Math.atan2(dir.x, dir.z)
      let diff = target - phys.facing
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      phys.facing += diff * Math.min(1, dt * 20)
    }

    // ---- vertical: every move in water is his input, nothing drifts
    const grounded =
      !swimming &&
      world.boxHits(phys.pos.x - PLAYER_W / 2, phys.pos.y - 0.06, phys.pos.z - PLAYER_W / 2, PLAYER_W, 0.06, PLAYER_W)
    if (swimming) {
      const shallow = world.solidAt(phys.pos.x, phys.pos.y - 0.05, phys.pos.z)
      if (controls.jump && shallow) {
        // standing in shallow water: a normal hop out
        phys.vel.y = JUMP
        sfx.jump()
        phys.onGround = false
      } else {
        const floatY = WATER_Y + 1 - 1.5
        let targetVy = 0 // no input: hold this depth
        if (controls.jump) targetVy = 3.2 // deliberate stroke upward
        else if (diving) targetVy = -2.8 // look down + forward dives
        if (targetVy > 0 && phys.pos.y >= floatY) targetVy = 1.2 // can push up to the surface, not into the air
        // water damps a fall and stops him where he lets go
        phys.vel.y += (targetVy - phys.vel.y) * Math.min(1, 16 * dt)
        phys.onGround = false
      }
    } else {
      phys.vel.y -= GRAVITY * dt
      if (controls.jump && grounded) {
        phys.vel.y = JUMP
        phys.onGround = false
        sfx.jump()
      }
    }
    controls.jump = false

    // ---- collide, one axis at a time
    const tryMove = (axis: 'x' | 'y' | 'z', amount: number) => {
      if (amount === 0) return
      const before = phys.pos[axis]
      phys.pos[axis] += amount
      const hit = world.boxHits(phys.pos.x - PLAYER_W / 2, phys.pos.y, phys.pos.z - PLAYER_W / 2, PLAYER_W, PLAYER_H, PLAYER_W)
      if (hit) {
        phys.pos[axis] = before
        if (axis === 'y') {
          if (amount < 0) phys.onGround = true
          phys.vel.y = 0
        }
        if (axis === 'x') phys.vel.x = 0
        if (axis === 'z') phys.vel.z = 0
      }
    }
    tryMove('y', phys.vel.y * dt)
    const beforeX = phys.pos.x
    const beforeZ = phys.pos.z
    tryMove('x', phys.vel.x * dt)
    tryMove('z', phys.vel.z * dt)
    const blocked = Math.abs(phys.pos.x - beforeX) < Math.abs(phys.vel.x * dt) * 0.5 ||
      Math.abs(phys.pos.z - beforeZ) < Math.abs(phys.vel.z * dt) * 0.5
    // One-block step-up: walking into a rise, or swimming into a bank, lifts
    // him up instead of stopping him dead.
    const nearSurface = swimming ? phys.pos.y > surfaceY - 1.9 : phys.onGround
    if (moving.current && blocked && !diving && nearSurface) {
      const up = phys.pos.y + 1.02
      const free = !world.boxHits(phys.pos.x - PLAYER_W / 2, up, phys.pos.z - PLAYER_W / 2, PLAYER_W, PLAYER_H, PLAYER_W)
      if (free) phys.pos.y = up
    }

    // fell out of the world
    if (phys.pos.y < -6) {
      phys.pos.set(world.spawn.x, world.spawn.y + 2, world.spawn.z)
      phys.vel.set(0, 0, 0)
    }
    phys.onGround =
      !swimming &&
      world.boxHits(
        phys.pos.x - PLAYER_W / 2,
        phys.pos.y - 0.06,
        phys.pos.z - PLAYER_W / 2,
        PLAYER_W,
        0.06,
        PLAYER_W,
      )

    // ---- breath: drains under the surface, refills in the air
    if (headUnder) water.breath = Math.max(0, water.breath - dt / BREATH_SECONDS)
    else water.breath = Math.min(1, water.breath + dt / 2.5)
    if (water.breath <= 0) {
      // out of air: he is pushed up toward the surface instead of taking damage
      phys.vel.y = Math.max(phys.vel.y, 4.4)
    }

    ;(window as unknown as { __tvPos?: typeof playerPos }).__tvPos = playerPos
    ;(window as unknown as { __tvSetPos?: (x: number, y: number, z: number) => void }).__tvSetPos = (x, y, z) =>
      phys.pos.set(x, y, z)
    playerPos.x = phys.pos.x
    playerPos.y = phys.pos.y
    playerPos.z = phys.pos.z

    if (root.current) {
      root.current.position.copy(phys.pos)
      root.current.rotation.y = phys.facing
    }

    // ---- camera
    const target = new THREE.Vector3(phys.pos.x, phys.pos.y + 1.45, phys.pos.z)
    const off = new THREE.Vector3(
      Math.sin(controls.cam.yaw) * Math.cos(controls.cam.pitch),
      Math.sin(controls.cam.pitch),
      Math.cos(controls.cam.yaw) * Math.cos(controls.cam.pitch),
    ).multiplyScalar(controls.cam.dist)
    const desired = target.clone().add(off)
    if (desired.y < 0.8) desired.y = 0.8
    // Keep the camera out of the terrain: pull it in until it is in open air.
    let camPos = desired.clone()
    for (let i = 0; i < 10; i++) {
      const solid = world.boxHits(camPos.x - 0.2, camPos.y - 0.2, camPos.z - 0.2, 0.4, 0.4, 0.4)
      if (!solid) break
      const shrink = Math.max(0.5, 1 - (i + 1) * 0.05)
      camPos = target.clone().add(off.clone().multiplyScalar(shrink))
      if (camPos.y < 0.8) camPos.y = 0.8
    }
    camera.position.lerp(camPos, 1 - Math.pow(0.0006, dt))
    camera.lookAt(target)

    // ---- aim ray, ghost preview, tap action
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(aim.current, camera)
    const o = raycaster.ray.origin
    const d = raycaster.ray.direction
    const hit = world.raycast(o, d, 16)
    rayHit.hit = hit

    let gx = 0
    let gy = 0
    let gz = 0
    let show = false
    if (hit) {
      const distToPlayer = Math.hypot(hit.x + 0.5 - phys.pos.x, hit.y + 0.5 - (phys.pos.y + 1), hit.z + 0.5 - phys.pos.z)
      if (distToPlayer < 8.5) {
        const build = store.get().mode === 'build'
        gx = hit.x + (build ? hit.nx : 0)
        gy = hit.y + (build ? hit.ny : 0)
        gz = hit.z + (build ? hit.nz : 0)
        show = true
      }
    }
    if (ghost.current) {
      ghost.current.visible = show
      if (show) ghost.current.position.set(gx + 0.5, gy + 0.5, gz + 0.5)
    }

    const tap = controls.tap
    if (tap) {
      controls.tap = null
      if (show) {
        const build = tap.mode === 'build'
        const targetBlock = world.get(gx, gy, gz)
        if (build) {
          const blockedByPlayer = world.boxHits(gx + 0.02, gy + 0.02, gz + 0.02, 0.96, 0.96, 0.96)
          if (targetBlock === 0 && !blockedByPlayer) {
            world.set(gx, gy, gz, store.get().block)
            net.sendEdit(gx, gy, gz, store.get().block)
            sfx.place()
          }
        } else if (targetBlock !== 0) {
          // never delete the ground straight under the player
          const under = Math.floor(phys.pos.x) === gx && Math.floor(phys.pos.z) === gz && gy <= phys.pos.y
          if (!under) {
            world.set(gx, gy, gz, 0)
            net.sendEdit(gx, gy, gz, 0)
            sfx.break()
          }
        }
      }
    }
  })

  const bubble = useStore((s) => s.bubble)
  const showBubble = bubble && bubble.from === cfg.id

  return (
    <>
      <group ref={root}>
        <Character cfg={cfg} movingRef={moving} />
        {showBubble && (
          <Html position={[0, 2.5, 0]} center distanceFactor={9} zIndexRange={[20, 0]}>
            <div className="tv-bubble">{bubble!.text}</div>
          </Html>
        )}
      </group>
      <group ref={ghost} visible={false}>
        <mesh>
          <boxGeometry args={[1.03, 1.03, 1.03]} />
          <meshBasicMaterial color={mode === 'build' ? '#b9a5ff' : '#ff8f9a'} transparent opacity={0.22} depthWrite={false} />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(1.03, 1.03, 1.03)]} />
          <lineBasicMaterial color={mode === 'build' ? '#efe7ff' : '#ffd0d4'} transparent opacity={0.95} />
        </lineSegments>
      </group>
    </>
  )
}

export function RemotePlayer() {
  const peerId = useStore((s) => s.peerId)
  const [alive, setAlive] = useState(false)
  const cfg = useMemo(() => (peerId ? PLAYERS[peerId] : PLAYERS.malak), [peerId])
  const group = useRef<THREE.Group>(null)
  const target = useRef(new THREE.Vector3(world.spawn.x + 2, world.spawn.y, world.spawn.z))
  const facing = useRef(0)
  const [moving, setMoving] = useState(false)
  const bubble = useStore((s) => s.bubble)

  useEffect(() => {
    net.onPeerState = (s: PeerState) => {
      target.current.set(s.x, s.y, s.z)
      facing.current = s.ry
      setMoving(s.moving)
      setAlive(true)
    }
    net.onPeerLeave = () => setAlive(false)
    return () => {
      net.onPeerState = null
      net.onPeerLeave = null
    }
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (net.peer && Date.now() - net.peer.at > 6000) setAlive(false)
    }, 1500)
    return () => window.clearInterval(id)
  }, [])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    g.position.lerp(target.current, Math.min(1, dt * 9))
    let diff = facing.current - g.rotation.y
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    g.rotation.y += diff * Math.min(1, dt * 10)
  })

  if (!alive || !peerId) return null
  const showBubble = bubble && bubble.from === cfg.id

  return (
    <group ref={group} position={[target.current.x, target.current.y, target.current.z]}>
      <Character cfg={cfg} moving={moving} />
      <Html position={[0, 2.2, 0]} center distanceFactor={12} zIndexRange={[15, 0]}>
        <div className="tv-nametag">{cfg.name}</div>
      </Html>
      {showBubble && (
        <Html position={[0, 2.8, 0]} center distanceFactor={9} zIndexRange={[20, 0]}>
          <div className="tv-bubble">{bubble!.text}</div>
        </Html>
      )}
    </group>
  )
}
