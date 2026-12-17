export interface CameraRig {
  yaw: number
  pitch: number
  dist: number
}

export const controls = {
  /** Joystick vector, -1..1 on each axis. */
  move: { x: 0, z: 0, sprint: false },
  jump: false,
  cam: { yaw: 0.7, pitch: 0.3, dist: 4.4 } as CameraRig,
  /** Screen point (NDC) of a tap waiting to be resolved into a place action. */
  tap: null as { x: number; y: number } | null,
}

// exposed so a screenshot pass can frame the island without touching a finger
;(window as unknown as { __tvControls?: typeof controls }).__tvControls = controls
