import { world } from './worldRuntime'
import { BLOCKS, hardnessOf } from './blocks'
import { miningState, resetMining } from './aimState'
import { burst } from './particles'
import { net } from '../net/net'
import { sfx } from './sound'
import type { Hit } from './voxelRay'

/** How long a press has to last before it counts as mining rather than a tap. */
export const HOLD_SECONDS = 0.18

function breakBlock(x: number, y: number, z: number, id: number) {
  world.set(x, y, z, 0)
  net.sendEdit(x, y, z, 0)
  burst(x + 0.5, y + 0.5, z + 0.5, id, 22, { speed: 3.4, size: 0.14, ttl: 0.8 })
  sfx.break()
}

/**
 * Advances mining on whatever the ray is pointing at. Returns true on the frame
 * a block is destroyed. Progress is per block: looking away, letting go, or
 * moving to another block starts it over, so a tap can never delete anything.
 */
export function stepMining(dt: number, hit: Hit | null, holding: boolean): boolean {
  if (!holding || !hit) {
    resetMining()
    return false
  }
  const id = world.get(hit.x, hit.y, hit.z)
  const def = BLOCKS[id]
  if (!def || def.water) {
    resetMining()
    return false
  }
  if (!miningState.has || miningState.x !== hit.x || miningState.y !== hit.y || miningState.z !== hit.z) {
    miningState.has = true
    miningState.x = hit.x
    miningState.y = hit.y
    miningState.z = hit.z
    miningState.progress = 0
    miningState.stage = 0
    miningState.digTimer = 0
  }
  miningState.active = true
  miningState.hardness = hardnessOf(id)
  miningState.progress = Math.min(1, miningState.progress + dt / miningState.hardness)
  miningState.stage = Math.min(9, Math.floor(miningState.progress * 10))

  // chips and a scrape while he works, so the hold reads as effort
  miningState.digTimer += dt
  if (miningState.digTimer > 0.19) {
    miningState.digTimer = 0
    sfx.dig()
    burst(hit.px, hit.py, hit.pz, id, 2, { speed: 1.3, size: 0.08, ttl: 0.45, spread: 0.12 })
  }

  if (miningState.progress >= 1) {
    breakBlock(hit.x, hit.y, hit.z, id)
    // keep holding: the next frame re-acquires whatever is behind it
    miningState.has = false
    miningState.progress = 0
    miningState.stage = -1
    return true
  }
  return false
}

export function cancelMining() {
  resetMining()
}
