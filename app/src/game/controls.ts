export interface CameraRig {
  yaw: number
  pitch: number
  dist: number
}

export const controls = {
  /** Joystick vector, -1..1 on each axis. */
  move: { x: 0, z: 0 },
  jump: false,
  cam: { yaw: 0.7, pitch: 0.34, dist: 10.5 } as CameraRig,
  /** Screen-space tap waiting to be resolved into a place/break action. */
  tap: null as { x: number; y: number; mode: 'build' | 'break' } | null,
}

// exposed so a screenshot pass can frame the island without touching a finger
;(window as unknown as { __tvControls?: typeof controls }).__tvControls = controls
