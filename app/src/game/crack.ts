import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Ten-stage crack overlay, the way Minecraft shows mining progress. Every stage
// is a superset of the one before, so the crack only ever grows.
// ---------------------------------------------------------------------------

export const CRACK_STAGES = 10
const TILE = 32

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

/** Branching cracks from the middle of the face, in tile pixels. */
function crackSegments(): number[][] {
  const r = rng(9137)
  const segs: number[][] = []
  const walk = (x: number, y: number, ang: number, len: number, depth: number) => {
    let px = x
    let py = y
    let a = ang
    for (let i = 0; i < len; i++) {
      a += (r() - 0.5) * 1.15
      const nx = px + Math.cos(a) * 2.1
      const ny = py + Math.sin(a) * 2.1
      segs.push([px, py, nx, ny])
      px = nx
      py = ny
      if (depth > 0 && r() > 0.62) walk(px, py, a + (r() > 0.5 ? 1 : -1) * (0.5 + r() * 0.7), Math.max(1, len - 2), depth - 1)
    }
  }
  for (let i = 0; i < 7; i++) walk(TILE / 2, TILE / 2, (i / 7) * Math.PI * 2 + r() * 0.6, 5, 1)
  // a couple of loose chips off the main runs, so the last stages read broken
  for (let i = 0; i < 6; i++) {
    const x = 4 + r() * (TILE - 8)
    const y = 4 + r() * (TILE - 8)
    walk(x, y, r() * Math.PI * 2, 2, 0)
  }
  return segs
}

let texture: THREE.CanvasTexture | null = null
let material: THREE.MeshBasicMaterial | null = null

export function crackTexture(): THREE.CanvasTexture {
  if (texture) return texture
  const segs = crackSegments()
  const canvas = document.createElement('canvas')
  canvas.width = TILE * CRACK_STAGES
  canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  for (let stage = 0; stage < CRACK_STAGES; stage++) {
    const ox = stage * TILE
    const upto = Math.round(((stage + 1) / CRACK_STAGES) * segs.length)
    ctx.save()
    ctx.beginPath()
    ctx.rect(ox, 0, TILE, TILE)
    ctx.clip()
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let i = 0; i < upto; i++) {
      const s = segs[i]
      ctx.moveTo(ox + s[0], s[1])
      ctx.lineTo(ox + s[2], s[3])
    }
    ctx.stroke()
    // a thin bright edge makes the crack read on dark blocks too
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    for (let i = 0; i < upto; i++) {
      const s = segs[i]
      ctx.moveTo(ox + s[0] + 0.7, s[1] + 0.7)
      ctx.lineTo(ox + s[2] + 0.7, s[3] + 0.7)
    }
    ctx.stroke()
    ctx.restore()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.colorSpace = THREE.SRGBColorSpace
  texture = tex
  return tex
}

export function crackMaterial(): THREE.MeshBasicMaterial {
  if (material) return material
  material = new THREE.MeshBasicMaterial({
    map: crackTexture(),
    transparent: true,
    opacity: 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    toneMapped: false,
  })
  return material
}
