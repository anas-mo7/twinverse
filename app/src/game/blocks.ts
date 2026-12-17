import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Procedural texture atlas. Every block face is drawn on a canvas: noise,
// grain, cracks and highlights, so no surface is a flat colour.
// ---------------------------------------------------------------------------

export const TILE = 32
export const COLS = 4
export const ROWS = 8
export const SIZE_W = TILE * COLS
const SIZE_H = TILE * ROWS

export const T = {
  grassTop: 0,
  grassSide: 1,
  dirt: 2,
  stone: 3,
  sand: 4,
  logSide: 5,
  logTop: 6,
  leaves: 7,
  planks: 8,
  glass: 9,
  crystal: 10,
  heart: 11,
  path: 12,
  brick: 13,
  water: 14,
  snow: 15,
  leavesWarm: 16,
  leavesTeal: 17,
  gem: 18,
  stoneMoss: 19,
}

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

function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)))
  return `#${c.getHexString()}`
}

function base(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, TILE, TILE)
}

function noise(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, amount = 0.16, density = 0.55) {
  const r = rng(seed)
  const img = ctx.getImageData(x, y, TILE, TILE)
  for (let i = 0; i < img.data.length; i += 4) {
    if (r() > density) continue
    const d = (r() - 0.5) * 255 * amount
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + d))
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + d))
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + d))
  }
  ctx.putImageData(img, x, y)
}

function speckle(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, color: string, count: number, maxR = 2) {
  const r = rng(seed)
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) {
    const px = x + r() * TILE
    const py = y + r() * TILE
    const rad = 0.5 + r() * maxR
    ctx.beginPath()
    ctx.arc(px, py, rad, 0, Math.PI * 2)
    ctx.fill()
  }
}

function tileAt(i: number): [number, number] {
  return [(i % COLS) * TILE, Math.floor(i / COLS) * TILE]
}

function drawTile(ctx: CanvasRenderingContext2D, id: number) {
  const [x, y] = tileAt(id)
  const r = rng(1000 + id * 977)

  switch (id) {
    case T.grassTop: {
      base(ctx, x, y, '#5d8f57')
      noise(ctx, x, y, 11, 0.22, 0.9)
      for (let i = 0; i < 90; i++) {
        const px = x + r() * TILE
        const py = y + r() * TILE
        ctx.strokeStyle = r() > 0.5 ? '#6ba365' : '#487a44'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(px + (r() - 0.5) * 2, py - 2 - r() * 3)
        ctx.stroke()
      }
      break
    }
    case T.grassSide: {
      base(ctx, x, y, '#7a5236')
      noise(ctx, x, y, 12, 0.2, 0.8)
      // grass lip over dirt: a deep green band with roots hanging into the soil,
      // so a one-block step reads as turf rather than a brown wall
      ctx.fillStyle = '#5d8f57'
      ctx.fillRect(x, y, TILE, 16)
      ctx.fillStyle = '#3d7d3c'
      for (let i = 0; i < TILE; i += 3) {
        const h = 8 + Math.floor(r() * 7)
        ctx.fillRect(x + i, y + 16 - h + 8, 2, h)
      }
      ctx.fillStyle = '#2f6b30'
      for (let i = 1; i < TILE; i += 5) {
        const h = 5 + Math.floor(r() * 6)
        ctx.fillRect(x + i, y + 16, 1, h)
      }
      speckle(ctx, x, y + 17, 13, 'rgba(60,40,25,0.5)', 30, 1.6)
      break
    }
    case T.dirt: {
      base(ctx, x, y, '#7a5236')
      noise(ctx, x, y, 14, 0.24, 0.9)
      speckle(ctx, x, y, 15, 'rgba(52,34,20,0.55)', 60, 1.8)
      speckle(ctx, x, y, 16, 'rgba(150,110,80,0.35)', 30, 1.2)
      break
    }
    case T.stone: {
      base(ctx, x, y, '#8a8f9c')
      noise(ctx, x, y, 17, 0.2, 0.95)
      ctx.strokeStyle = 'rgba(58,62,74,0.55)'
      ctx.lineWidth = 1
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        let px = x + r() * TILE
        let py = y + r() * TILE
        ctx.moveTo(px, py)
        for (let k = 0; k < 4; k++) {
          px += (r() - 0.5) * 10
          py += (r() - 0.5) * 10
          ctx.lineTo(px, py)
        }
        ctx.stroke()
      }
      speckle(ctx, x, y, 18, 'rgba(200,205,215,0.25)', 40, 1.4)
      break
    }
    case T.sand: {
      base(ctx, x, y, '#e2cf9b')
      noise(ctx, x, y, 19, 0.14, 0.9)
      speckle(ctx, x, y, 20, 'rgba(180,155,105,0.4)', 70, 1.2)
      break
    }
    case T.logSide: {
      base(ctx, x, y, '#6b4a2f')
      for (let i = 0; i < TILE; i += 1) {
        const v = 0.5 + Math.sin(i * 0.9) * 0.1 + r() * 0.18
        ctx.fillStyle = `rgba(${Math.floor(90 * v + 40)},${Math.floor(62 * v + 26)},${Math.floor(38 * v + 16)},0.55)`
        ctx.fillRect(x + i, y, 1, TILE)
      }
      noise(ctx, x, y, 21, 0.16, 0.7)
      break
    }
    case T.logTop: {
      base(ctx, x, y, '#8a6440')
      const cx = x + TILE / 2
      const cy = y + TILE / 2
      for (let rad = TILE / 2; rad > 1; rad -= 3) {
        ctx.strokeStyle = rad % 6 === 0 ? '#6b4a2f' : '#9c7350'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(cx, cy, rad, 0, Math.PI * 2)
        ctx.stroke()
      }
      break
    }
    case T.leaves: {
      base(ctx, x, y, '#22592f')
      noise(ctx, x, y, 22, 0.3, 1)
      for (let i = 0; i < 70; i++) {
        const px = x + r() * TILE
        const py = y + r() * TILE
        ctx.fillStyle = r() > 0.45 ? 'rgba(88,170,90,0.75)' : 'rgba(20,70,32,0.7)'
        ctx.beginPath()
        ctx.ellipse(px, py, 1.6 + r() * 2.2, 1.2 + r() * 1.6, r() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
      // punch gaps so the crown has a broken silhouette
      const gaps = rng(77)
      for (let i = 0; i < 34; i++) {
        const px = x + gaps() * TILE
        const py = y + gaps() * TILE
        const rad = 1.2 + gaps() * 3.4
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.beginPath()
        ctx.arc(px, py, rad, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case T.planks: {
      base(ctx, x, y, '#b98a54')
      noise(ctx, x, y, 23, 0.12, 0.8)
      for (let row = 0; row < 4; row++) {
        const py = y + row * 8
        ctx.fillStyle = 'rgba(90,60,32,0.45)'
        ctx.fillRect(x, py, TILE, 1)
        ctx.fillStyle = 'rgba(220,180,130,0.25)'
        ctx.fillRect(x, py + 1, TILE, 1)
        ctx.strokeStyle = 'rgba(120,85,50,0.35)'
        ctx.beginPath()
        ctx.moveTo(x + (row % 2 ? 6 : 20), py + 3)
        ctx.lineTo(x + (row % 2 ? 6 : 20) + 10, py + 3)
        ctx.stroke()
      }
      break
    }
    case T.glass: {
      ctx.clearRect(x, y, TILE, TILE)
      ctx.fillStyle = 'rgba(180,225,255,0.35)'
      ctx.fillRect(x, y, TILE, TILE)
      ctx.strokeStyle = 'rgba(235,250,255,0.9)'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2)
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + 5, y + TILE - 6)
      ctx.lineTo(x + TILE - 8, y + 5)
      ctx.stroke()
      break
    }
    case T.crystal: {
      base(ctx, x, y, '#2c1650')
      // a cluster of tall facets, each with its own light and dark side
      const facets: [number, number, number, number, string, string][] = [
        [4, 26, 10, 6, '#8f5cff', '#5a2fa8'],
        [14, 30, 9, 2, '#b98bff', '#6b3bd0'],
        [23, 26, 8, 6, '#7a45e0', '#4a2585'],
        [8, 18, 12, 8, '#a678ff', '#5f33b8'],
        [20, 16, 11, 10, '#8b5cff', '#54299c'],
      ]
      facets.forEach(([fx, fy, fw, fh, light, dark]) => {
        ctx.fillStyle = light
        ctx.beginPath()
        ctx.moveTo(x + fx + fw / 2, y + fy - 6)
        ctx.lineTo(x + fx + fw, y + fy + fh)
        ctx.lineTo(x + fx, y + fy + fh)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.moveTo(x + fx + fw / 2, y + fy - 6)
        ctx.lineTo(x + fx, y + fy + fh)
        ctx.lineTo(x + fx + fw * 0.45, y + fy + fh)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = 'rgba(240,225,255,0.55)'
        ctx.lineWidth = 0.7
        ctx.beginPath()
        ctx.moveTo(x + fx + fw / 2, y + fy - 6)
        ctx.lineTo(x + fx + fw / 2, y + fy + fh)
        ctx.stroke()
      })
      noise(ctx, x, y, 24, 0.12, 0.5)
      break
    }
    case T.heart: {
      base(ctx, x, y, '#ff5d8f')
      noise(ctx, x, y, 25, 0.14, 0.8)
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.beginPath()
      ctx.ellipse(x + 10, y + 9, 4, 3, -0.5, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case T.path: {
      base(ctx, x, y, '#9a9384')
      noise(ctx, x, y, 26, 0.2, 0.9)
      const stones: [number, number, number, number][] = [
        [1, 1, 14, 13],
        [16, 1, 14, 9],
        [1, 15, 9, 16],
        [11, 11, 10, 9],
        [22, 11, 9, 8],
        [11, 21, 10, 10],
        [22, 20, 9, 11],
      ]
      stones.forEach(([sx, sy, sw, sh], i) => {
        ctx.fillStyle = i % 2 ? '#a8a196' : '#8b8478'
        ctx.beginPath()
        ctx.roundRect(x + sx, y + sy, sw, sh, 3)
        ctx.fill()
        ctx.strokeStyle = 'rgba(60,58,52,0.35)'
        ctx.stroke()
      })
      break
    }
    case T.brick: {
      base(ctx, x, y, '#8d8f9a')
      noise(ctx, x, y, 27, 0.16, 0.9)
      ctx.strokeStyle = 'rgba(50,52,60,0.6)'
      ctx.lineWidth = 2
      for (let row = 0; row < 4; row++) {
        const py = y + row * 8
        ctx.beginPath()
        ctx.moveTo(x, py)
        ctx.lineTo(x + TILE, py)
        ctx.stroke()
        const off = row % 2 ? 8 : 16
        ctx.beginPath()
        ctx.moveTo(x + off, py)
        ctx.lineTo(x + off, py + 8)
        ctx.stroke()
      }
      break
    }
    case T.water: {
      base(ctx, x, y, '#2f7fb5')
      noise(ctx, x, y, 28, 0.12, 0.8)
      break
    }
    case T.snow: {
      base(ctx, x, y, '#eef4ff')
      noise(ctx, x, y, 29, 0.08, 0.9)
      break
    }
    case T.leavesWarm: {
      ctx.clearRect(x, y, TILE, TILE)
      base(ctx, x, y, '#5c8a2f')
      noise(ctx, x, y, 41, 0.24, 1)
      for (let i = 0; i < 58; i++) {
        const px = x + r() * TILE
        const py = y + r() * TILE
        ctx.fillStyle = r() > 0.5 ? 'rgba(132,168,66,0.5)' : 'rgba(56,90,30,0.5)'
        ctx.beginPath()
        ctx.ellipse(px, py, 1.4 + r() * 2, 1 + r() * 1.4, r() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
      const gaps = rng(78)
      for (let i = 0; i < 34; i++) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.beginPath()
        ctx.arc(x + gaps() * TILE, y + gaps() * TILE, 1.2 + gaps() * 3.4, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case T.leavesTeal: {
      ctx.clearRect(x, y, TILE, TILE)
      base(ctx, x, y, '#1f6b5e')
      noise(ctx, x, y, 42, 0.24, 1)
      for (let i = 0; i < 58; i++) {
        const px = x + r() * TILE
        const py = y + r() * TILE
        ctx.fillStyle = r() > 0.5 ? 'rgba(56,132,106,0.5)' : 'rgba(14,58,52,0.5)'
        ctx.beginPath()
        ctx.ellipse(px, py, 1.4 + r() * 2, 1 + r() * 1.4, r() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
      const gaps = rng(79)
      for (let i = 0; i < 34; i++) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.beginPath()
        ctx.arc(x + gaps() * TILE, y + gaps() * TILE, 1.2 + gaps() * 3.4, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case T.gem: {
      base(ctx, x, y, '#3a1d63')
      noise(ctx, x, y, 43, 0.1, 0.4)
      break
    }
    case T.stoneMoss: {
      base(ctx, x, y, '#7f8a7a')
      noise(ctx, x, y, 44, 0.2, 0.9)
      for (let i = 0; i < 26; i++) {
        const px = x + r() * TILE
        const py = y + r() * TILE
        ctx.fillStyle = 'rgba(76,132,72,0.55)'
        ctx.beginPath()
        ctx.ellipse(px, py, 1.6 + r() * 3, 1.2 + r() * 2, r() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
  }
}

let atlasTexture: THREE.CanvasTexture | null = null
let atlasCanvas: HTMLCanvasElement | null = null

export function getAtlasCanvas(): HTMLCanvasElement {
  if (atlasCanvas) return atlasCanvas
  const canvas = document.createElement('canvas')
  canvas.width = SIZE_W
  canvas.height = SIZE_H
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < COLS * ROWS; i++) drawTile(ctx, i)
  atlasCanvas = canvas
  return canvas
}

/** Pixel rect of one atlas tile, for drawing block icons in the HUD. */
export function tileRect(tile: number): [number, number, number, number] {
  const [x, y] = tileAt(tile)
  return [x, y, TILE, TILE]
}

export function getAtlas(): THREE.CanvasTexture {
  if (atlasTexture) return atlasTexture
  const canvas = getAtlasCanvas()
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.minFilter = THREE.LinearFilter
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  atlasTexture = tex
  return tex
}

// ---------------------------------------------------------------------------
// Block definitions
// ---------------------------------------------------------------------------

export interface BlockDef {
  id: number
  key: string
  name: string
  top: number
  side: number
  bottom: number
  glow?: boolean
  glass?: boolean
  water?: boolean
  cutout?: boolean
  solid: boolean
  tintJitter: number
}

export const B = {
  air: 0,
  grass: 1,
  dirt: 2,
  stone: 3,
  sand: 4,
  log: 5,
  leaves: 6,
  planks: 7,
  glass: 8,
  crystal: 9,
  heart: 10,
  path: 11,
  brick: 12,
  snow: 13,
  water: 14,
  leavesWarm: 15,
  leavesTeal: 16,
  mossStone: 17,
} as const

export const BLOCKS: Record<number, BlockDef> = {
  1: { id: 1, key: 'grass', name: 'عشب', top: T.grassTop, side: T.grassSide, bottom: T.dirt, solid: true, tintJitter: 0.06 },
  2: { id: 2, key: 'dirt', name: 'تراب', top: T.dirt, side: T.dirt, bottom: T.dirt, solid: true, tintJitter: 0.05 },
  3: { id: 3, key: 'stone', name: 'حجر', top: T.stone, side: T.stone, bottom: T.stone, solid: true, tintJitter: 0.05 },
  4: { id: 4, key: 'sand', name: 'رمل', top: T.sand, side: T.sand, bottom: T.sand, solid: true, tintJitter: 0.04 },
  5: { id: 5, key: 'log', name: 'خشب', top: T.logTop, side: T.logSide, bottom: T.logTop, solid: true, tintJitter: 0.04 },
  6: { id: 6, key: 'leaves', name: 'ورق', top: T.leaves, side: T.leaves, bottom: T.leaves, solid: true, cutout: true, tintJitter: 0.08 },
  7: { id: 7, key: 'planks', name: 'ألواح', top: T.planks, side: T.planks, bottom: T.planks, solid: true, tintJitter: 0.03 },
  8: { id: 8, key: 'glass', name: 'إزاز', top: T.glass, side: T.glass, bottom: T.glass, solid: true, glass: true, tintJitter: 0 },
  9: { id: 9, key: 'crystal', name: 'كريستال', top: T.crystal, side: T.crystal, bottom: T.crystal, solid: true, glow: true, tintJitter: 0 },
  10: { id: 10, key: 'heart', name: 'قلب', top: T.heart, side: T.heart, bottom: T.heart, solid: true, glow: true, tintJitter: 0 },
  11: { id: 11, key: 'path', name: 'حجر ماشي', top: T.path, side: T.path, bottom: T.stone, solid: true, tintJitter: 0.05 },
  12: { id: 12, key: 'brick', name: 'طوب', top: T.brick, side: T.brick, bottom: T.brick, solid: true, tintJitter: 0.04 },
  14: { id: 14, key: 'water', name: 'مية', top: T.water, side: T.water, bottom: T.water, solid: false, water: true, tintJitter: 0 },
  13: { id: 13, key: 'snow', name: 'تلج', top: T.snow, side: T.snow, bottom: T.snow, solid: true, tintJitter: 0.02 },
  15: { id: 15, key: 'leavesWarm', name: 'ورق دافي', top: T.leavesWarm, side: T.leavesWarm, bottom: T.leavesWarm, solid: true, cutout: true, tintJitter: 0.07 },
  16: { id: 16, key: 'leavesTeal', name: 'ورق بحري', top: T.leavesTeal, side: T.leavesTeal, bottom: T.leavesTeal, solid: true, cutout: true, tintJitter: 0.07 },
  17: { id: 17, key: 'mossStone', name: 'حجر طحلب', top: T.stoneMoss, side: T.stoneMoss, bottom: T.stone, solid: true, tintJitter: 0.05 },
}

// ---------------------------------------------------------------------------
// Mining time per block, in seconds with a bare hand. Soft ground gives quickly,
// stone and crystal take real work, leaves and glass barely hold at all.
// ---------------------------------------------------------------------------

export const HARDNESS: Record<number, number> = {
  [B.leaves]: 0.3,
  [B.leavesWarm]: 0.3,
  [B.leavesTeal]: 0.3,
  [B.glass]: 0.45,
  [B.sand]: 0.55,
  [B.snow]: 0.5,
  [B.dirt]: 0.6,
  [B.grass]: 0.7,
  [B.heart]: 0.9,
  [B.planks]: 1.1,
  [B.log]: 1.35,
  [B.path]: 1.6,
  [B.brick]: 1.8,
  [B.stone]: 2.1,
  [B.mossStone]: 2.1,
  [B.crystal]: 2.6,
}

export function hardnessOf(id: number): number {
  return HARDNESS[id] ?? 1
}

/** The nine blocks he starts with in the bar. */
export const DEFAULT_HOTBAR: number[] = [B.grass, B.dirt, B.stone, B.planks, B.log, B.glass, B.crystal, B.brick, B.sand]

const geomCache = new Map<number, THREE.BufferGeometry>()

export function blockGeometry(id: number): THREE.BufferGeometry {
  const cached = geomCache.get(id)
  if (cached) return cached
  const def = BLOCKS[id]
  const g = new THREE.BoxGeometry(1, 1, 1)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  // BoxGeometry group order: +x, -x, +y, -y, +z, -z (4 verts each)
  const faces = [def.side, def.side, def.top, def.bottom, def.side, def.side]
  for (let f = 0; f < 6; f++) {
    const tile = faces[f]
    const cx = (tile % COLS) / COLS
    const cy = Math.floor(tile / COLS) / ROWS
    const w = 1 / COLS
    const h = 1 / ROWS
    const pad = 0.5 / SIZE_W
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      const u = uv.getX(i)
      const vv = uv.getY(i)
      uv.setXY(i, cx + pad + u * (w - pad * 2), 1 - (cy + h) + pad + vv * (h - pad * 2))
    }
  }
  uv.needsUpdate = true
  geomCache.set(id, g)
  return g
}

let materials: {
  base: THREE.MeshStandardMaterial
  glow: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  water: THREE.MeshStandardMaterial
  cutout: THREE.MeshStandardMaterial
} | null = null

export function getMaterials() {
  if (materials) return materials
  const atlas = getAtlas()
  materials = {
    base: new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.92, metalness: 0.02 }),
    glow: new THREE.MeshStandardMaterial({
      map: atlas,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: atlas,
      emissiveIntensity: 0.85,
      roughness: 0.35,
      metalness: 0.1,
    }),
    glass: new THREE.MeshStandardMaterial({
      map: atlas,
      transparent: true,
      opacity: 0.45,
      roughness: 0.08,
      metalness: 0.2,
      depthWrite: false,
    }),
    cutout: new THREE.MeshStandardMaterial({
      map: atlas,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0,
    }),
    water: new THREE.MeshStandardMaterial({
      map: atlas,
      color: '#6fb4d8',
      transparent: true,
      opacity: 0.72,
      roughness: 0.08,
      metalness: 0.35,
      depthWrite: false,
    }),
  }
  return materials
}

export function materialFor(id: number) {
  const def = BLOCKS[id]
  const m = getMaterials()
  if (def.cutout) return m.cutout
  if (def.water) return m.water
  if (def.glass) return m.glass
  if (def.glow) return m.glow
  return m.base
}

export function blockColor(id: number): string {
  switch (id) {
    case B.grass:
      return '#4e9a4b'
    case B.dirt:
      return '#7a5236'
    case B.stone:
      return '#8a8f9c'
    case B.sand:
      return '#e2cf9b'
    case B.log:
      return '#6b4a2f'
    case B.leaves:
      return '#2f7a3d'
    case B.planks:
      return '#b98a54'
    case B.glass:
      return '#bfe6ff'
    case B.crystal:
      return '#8b5cff'
    case B.heart:
      return '#ff5d8f'
    case B.path:
      return '#9a9384'
    case B.brick:
      return '#8d8f9a'
    case B.snow:
      return '#eef4ff'
    case B.leavesWarm:
      return '#5c8a2f'
    case B.leavesTeal:
      return '#1f6b5e'
    case B.mossStone:
      return '#7f8a7a'
    case B.water:
      return '#4f93bd'
    default:
      return '#888'
  }
}

export { shade }
