// ---------------------------------------------------------------------------
// Exact voxel ray casting (Amanatides & Woo grid traversal).
//
// The old placement ray marched in fixed 0.04 steps and remembered the last
// cell it passed through. At a corner that "last cell" can be a diagonal
// neighbour, so a block could land one cell off the face he was looking at and
// leave a gap. A real DDA crosses exactly one cell boundary at a time and
// reports which axis it crossed, which is the face normal.
// ---------------------------------------------------------------------------

export interface Hit {
  /** Block cell that was hit. */
  x: number
  y: number
  z: number
  /** Face normal pointing back toward the ray: the cell to build on is
   *  (x + nx, y + ny, z + nz). */
  nx: number
  ny: number
  nz: number
  /** Distance along the ray from its origin to the entry face. */
  dist: number
  /** Exact entry point, for particles and crack placement. */
  px: number
  py: number
  pz: number
}

export type SolidFn = (x: number, y: number, z: number) => boolean

export function castVoxel(
  solid: SolidFn,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
): Hit | null {
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-6) return null
  dx /= len
  dy /= len
  dz /= len

  let x = Math.floor(ox)
  let y = Math.floor(oy)
  let z = Math.floor(oz)

  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0
  const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0

  const tDeltaX = stepX === 0 ? Infinity : Math.abs(1 / dx)
  const tDeltaY = stepY === 0 ? Infinity : Math.abs(1 / dy)
  const tDeltaZ = stepZ === 0 ? Infinity : Math.abs(1 / dz)

  let tMaxX = stepX === 0 ? Infinity : stepX > 0 ? (x + 1 - ox) / dx : (x - ox) / dx
  let tMaxY = stepY === 0 ? Infinity : stepY > 0 ? (y + 1 - oy) / dy : (y - oy) / dy
  let tMaxZ = stepZ === 0 ? Infinity : stepZ > 0 ? (z + 1 - oz) / dz : (z - oz) / dz

  // Origin already inside a block: report it with the face the ray came from.
  if (solid(x, y, z)) {
    return { x, y, z, nx: -stepX, ny: -stepY, nz: -stepZ, dist: 0, px: ox, py: oy, pz: oz }
  }

  let nx = 0
  let ny = 0
  let nz = 0
  let t = 0
  let guard = 0
  const limit = Math.ceil(maxDist * 3) + 8

  while (t <= maxDist && guard++ < limit) {
    if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
      x += stepX
      t = tMaxX
      tMaxX += tDeltaX
      nx = -stepX
      ny = 0
      nz = 0
    } else if (tMaxY <= tMaxZ) {
      y += stepY
      t = tMaxY
      tMaxY += tDeltaY
      nx = 0
      ny = -stepY
      nz = 0
    } else {
      z += stepZ
      t = tMaxZ
      tMaxZ += tDeltaZ
      nx = 0
      ny = 0
      nz = -stepZ
    }
    if (t > maxDist) break
    if (solid(x, y, z)) {
      return { x, y, z, nx, ny, nz, dist: t, px: ox + dx * t, py: oy + dy * t, pz: oz + dz * t }
    }
  }
  return null
}
