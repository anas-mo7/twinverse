import type { Hit } from './voxelRay'

/** What the player is aiming at right now. Written once per frame by the
 *  player rig, read by the ghost, the crack overlay and the HUD. Kept out of
 *  React state so the frame loop never re-renders the tree. */
export const aimState = {
  hit: null as Hit | null,
  /** Cell a tap would fill, or null when there is nothing to build on. */
  target: null as { x: number; y: number; z: number } | null,
  /** False when the cell is taken or would sit inside his own body. */
  canPlace: false,
  /** Ghost is drawn only while he is actually aiming, never mid-drag. */
  showGhost: false,
}

/** Live mining progress on one block. */
export const miningState = {
  active: false,
  has: false,
  x: 0,
  y: 0,
  z: 0,
  /** 0..1, how far through this block he is. */
  progress: 0,
  /** Crack stage 0..9, -1 when idle. */
  stage: -1,
  /** Seconds this block takes with a bare hand. */
  hardness: 1,
  digTimer: 0,
}

export function resetMining() {
  miningState.active = false
  miningState.has = false
  miningState.progress = 0
  miningState.stage = -1
  miningState.digTimer = 0
}
