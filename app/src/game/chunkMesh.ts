import * as THREE from 'three'
import { BLOCKS, COLS, ROWS, SIZE_W, B } from './blocks'
import { CHUNK, H, chunkIdx } from './worldgen'

const PAD = 0.5 / SIZE_W
const WATER = B.water

type Face = { n: [number, number, number]; v: number[][] }

const FACES: Face[] = [
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
]
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]]

const isWater = (n: number) => n === WATER || BLOCKS[n]?.water === true
const isGlass = (n: number) => BLOCKS[n]?.glass === true
const isCutout = (n: number) => BLOCKS[n]?.cutout === true

function occludes(neighbour: number, self: number) {
  if (neighbour === 0) return false
  if (isWater(neighbour) || isGlass(neighbour)) return false
  if (isCutout(neighbour) && isCutout(self)) return true
  return true
}

export interface ChunkGeoms {
  base: THREE.BufferGeometry | null
  cutout: THREE.BufferGeometry | null
  water: THREE.BufferGeometry | null
}

type Buf = { pos: number[]; uv: number[]; idx: number[] }

function finish(b: Buf): THREE.BufferGeometry | null {
  if (b.idx.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2))
  g.setIndex(b.idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

function tileUv(tile: number) {
  const cx = (tile % COLS) / COLS
  const cy = Math.floor(tile / COLS) / ROWS
  const w = 1 / COLS
  const h = 1 / ROWS
  return { u0: cx + PAD, v0: 1 - (cy + h) + PAD, w: w - PAD * 2, h: h - PAD * 2 }
}

/**
 * Builds one chunk's geometry. `at` resolves any world block, so faces on a
 * chunk border are culled against the neighbour instead of showing a seam.
 */
export function buildChunkGeometry(
  cx: number,
  cz: number,
  voxels: Uint8Array,
  at: (x: number, y: number, z: number) => number,
  maxY: number = H - 1,
): ChunkGeoms {
  const base: Buf = { pos: [], uv: [], idx: [] }
  const cutout: Buf = { pos: [], uv: [], idx: [] }
  const water: Buf = { pos: [], uv: [], idx: [] }
  const ox = cx * CHUNK
  const oz = cz * CHUNK

  const top = Math.min(H - 1, maxY)
  for (let y = 0; y <= top; y++) {
    for (let z = 0; z < CHUNK; z++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = voxels[chunkIdx(x, y, z)]
        if (id === 0) continue
        const def = BLOCKS[id]
        if (!def) continue
        const buf = isWater(id) ? water : def.cutout ? cutout : base
        const wx = ox + x
        const wz = oz + z
        for (let f = 0; f < 6; f++) {
          const face = FACES[f]
          // Same-chunk neighbours come straight out of the voxel array; only
          // the four border faces pay for a world lookup.
          const nx = x + face.n[0]
          const ny = y + face.n[1]
          const nz = z + face.n[2]
          const nb =
            nx >= 0 && nx < CHUNK && nz >= 0 && nz < CHUNK && ny >= 0 && ny < H
              ? voxels[chunkIdx(nx, ny, nz)]
              : at(wx + face.n[0], y + face.n[1], wz + face.n[2])
          if (isWater(id)) {
            if (nb !== 0) continue
          } else if (occludes(nb, id)) continue
          const tile = f === 2 ? def.top : f === 3 ? def.bottom : def.side
          const t = tileUv(tile)
          const start = buf.pos.length / 3
          for (let v = 0; v < 4; v++) {
            const p = face.v[v]
            buf.pos.push(wx + p[0], y + p[1], wz + p[2])
            buf.uv.push(t.u0 + UV[v][0] * t.w, t.v0 + UV[v][1] * t.h)
          }
          buf.idx.push(start, start + 1, start + 2, start, start + 2, start + 3)
        }
      }
    }
  }

  return { base: finish(base), cutout: finish(cutout), water: finish(water) }
}
