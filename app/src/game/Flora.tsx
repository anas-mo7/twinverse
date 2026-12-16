import { useMemo } from 'react'
import * as THREE from 'three'
import { world } from './worldRuntime'
import { B, BLOCKS } from './blocks'
import { idx, inBounds } from './terrain'
import { WORLD } from '../config'

const { W, D, H } = WORLD

function flowerTexture(kind: 'flower' | 'tuft') {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 64, 64)
  if (kind === 'flower') {
    ctx.strokeStyle = '#3f7d3a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(32, 62)
    ctx.lineTo(32, 30)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      ctx.beginPath()
      ctx.ellipse(32 + Math.cos(a) * 9, 24 + Math.sin(a) * 9, 7, 5, a, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#ffe9a8'
    ctx.beginPath()
    ctx.arc(32, 24, 6, 0, Math.PI * 2)
    ctx.fill()
  } else {
    for (let i = 0; i < 9; i++) {
      const x = 10 + Math.random() * 44
      const h = 26 + Math.random() * 26
      ctx.strokeStyle = i % 2 ? 'rgba(120,190,110,1)' : 'rgba(90,160,90,1)'
      ctx.lineWidth = 2 + Math.random() * 2
      ctx.beginPath()
      ctx.moveTo(x, 62)
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 12, 62 - h * 0.6, x + (Math.random() - 0.5) * 18, 62 - h)
      ctx.stroke()
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Crossed quads so a flower reads from any angle. */
function crossGeometry(size: number, height: number) {
  const g = new THREE.BufferGeometry()
  const h = size / 2
  const verts = [
    -h, 0, 0, h, 0, 0, h, height, 0, -h, height, 0,
    0, 0, -h, 0, 0, h, 0, height, h, 0, height, -h,
  ]
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]
  const index = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function Flora() {
  const { flowers, tufts } = useMemo(() => {
    const voxels = world.data.voxels
    const heights = world.data.heights
    const flowers: { x: number; y: number; z: number; c: THREE.Color }[] = []
    const tufts: { x: number; y: number; z: number }[] = []
    let seed = 991
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return seed / 0x7fffffff
    }
    const palette = ['#ff8bd1', '#ffd166', '#c9a6ff', '#ffffff', '#ff6b6b']
    for (let i = 0; i < 2600; i++) {
      const x = 4 + Math.floor(rnd() * (W - 8))
      const z = 4 + Math.floor(rnd() * (D - 8))
      const h = heights[z * W + x]
      if (h < 1 || h > H - 4) continue
      if (voxels[idx(x, h, z)] !== B.grass) continue
      if (voxels[idx(x, h + 1, z)] !== 0) continue
      const px = x + 0.2 + rnd() * 0.6
      const pz = z + 0.2 + rnd() * 0.6
      const py = h + 1
      if (rnd() > 0.72) {
        flowers.push({ x: px, y: py, z: pz, c: new THREE.Color(palette[Math.floor(rnd() * palette.length)]) })
      } else {
        tufts.push({ x: px, y: py, z: pz })
      }
    }
    return { flowers, tufts }
  }, [])

  const flowerGeo = useMemo(() => crossGeometry(0.44, 0.42), [])
  const tuftGeo = useMemo(() => crossGeometry(0.5, 0.34), [])
  const flowerTex = useMemo(() => flowerTexture('flower'), [])
  const tuftTex = useMemo(() => flowerTexture('tuft'), [])

  const flowerMesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: flowerTex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.8,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.06,
      emissiveMap: flowerTex,
    })
    const mesh = new THREE.InstancedMesh(flowerGeo, mat, Math.max(1, flowers.length))
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(1, 1, 1)
    flowers.forEach((f, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI)
      m.compose(new THREE.Vector3(f.x, f.y, f.z), q, s)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, f.c)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.frustumCulled = false
    return mesh
  }, [flowers, flowerGeo, flowerTex])

  const tuftMesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: tuftTex,
      transparent: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.9,
    })
    const mesh = new THREE.InstancedMesh(tuftGeo, mat, Math.max(1, tufts.length))
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(1, 1, 1)
    tufts.forEach((f, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI)
      m.compose(new THREE.Vector3(f.x, f.y, f.z), q, s)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    return mesh
  }, [tufts, tuftGeo, tuftTex])

  return (
    <group>
      <primitive object={tuftMesh} />
      <primitive object={flowerMesh} />
    </group>
  )
}

export { BLOCKS }
