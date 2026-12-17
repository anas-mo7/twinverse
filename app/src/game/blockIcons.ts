import { BLOCKS, getAtlasCanvas, tileRect } from './blocks'

// ---------------------------------------------------------------------------
// Isometric block icons for the hotbar and the inventory, drawn from the same
// texture atlas the world uses, so a slot looks like the block it places.
// ---------------------------------------------------------------------------

const cache = new Map<string, string>()

type Mat = [number, number, number, number, number, number]

function face(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLCanvasElement,
  rect: [number, number, number, number],
  m: Mat,
  shade: number,
) {
  ctx.save()
  ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5])
  ctx.beginPath()
  ctx.rect(0, 0, 1, 1)
  ctx.clip()
  ctx.drawImage(atlas, rect[0], rect[1], rect[2], rect[3], 0, 0, 1, 1)
  if (shade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${shade})`
    ctx.fillRect(0, 0, 1, 1)
  }
  ctx.restore()
}

export function blockIcon(id: number, size = 64): string {
  const key = `${id}:${size}`
  const hit = cache.get(key)
  if (hit) return hit
  const def = BLOCKS[id]
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  if (!def) {
    canvas.toDataURL()
    return canvas.toDataURL()
  }
  const S = size
  const atlas = getAtlasCanvas()
  const top = tileRect(def.top)
  const side = tileRect(def.side)

  // cube frame: top diamond, then the two visible sides
  const L: [number, number] = [S * 0.03, S * 0.28]
  const T: [number, number] = [S * 0.5, S * 0.04]
  const F: [number, number] = [S * 0.5, S * 0.52]
  const R: [number, number] = [S * 0.97, S * 0.28]
  const drop = S * 0.44

  const topMat: Mat = [T[0] - L[0], T[1] - L[1], F[0] - L[0], F[1] - L[1], L[0], L[1]]
  const leftMat: Mat = [F[0] - L[0], F[1] - L[1], 0, drop, L[0], L[1]]
  const rightMat: Mat = [R[0] - F[0], R[1] - F[1], 0, drop, F[0], F[1]]

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  face(ctx, atlas, top, topMat, 0)
  face(ctx, atlas, side, leftMat, 0.34)
  face(ctx, atlas, side, rightMat, 0.16)

  const url = canvas.toDataURL()
  cache.set(key, url)
  return url
}
