/** Live water state, written by the local player each frame and read by the
 *  camera, the HUD and the underwater fog. Kept out of React state so the
 *  frame loop never re-renders the tree. */
export const water = {
  /** Feet are in water. */
  submerged: false,
  /** Head is under the surface: fog, tint and breath all key off this. */
  headUnder: false,
  /** 1 = full breath, 0 = out. */
  breath: 1,
}

// exposed so a screenshot pass can read the live water state
;(window as unknown as { __tvWater?: typeof water }).__tvWater = water
