import * as THREE from 'three'
import { castVoxel, type Hit, type SolidFn } from './voxelRay'

/** How far he can reach from his own head, in blocks. Third person puts the
 *  camera behind him, so the ray has to start at his eyes or he would be able
 *  to build behind his own back. */
export const REACH = 6

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const camDir = new THREE.Vector3()
const tmp = new THREE.Vector3()
const dir = new THREE.Vector3()

/**
 * Casts from the player's eye through a screen point, keeping the exact
 * screen-space aim: the camera ray is sampled where it crosses the plane
 * through the eye, then the real cast starts at the eye.
 */
export function castFromScreen(
  camera: THREE.Camera,
  eye: THREE.Vector3,
  ndcX: number,
  ndcY: number,
  solid: SolidFn,
  reach = REACH,
): Hit | null {
  camera.getWorldDirection(camDir)
  ndc.set(ndcX, ndcY)
  ray.setFromCamera(ndc, camera)
  const denom = ray.ray.direction.dot(camDir)
  let t = 1
  if (Math.abs(denom) > 1e-4) {
    tmp.copy(eye).sub(ray.ray.origin)
    const cand = tmp.dot(camDir) / denom
    if (Number.isFinite(cand) && cand > 0) t = cand
  }
  dir.copy(ray.ray.direction).multiplyScalar(t).add(ray.ray.origin).sub(eye)
  if (dir.lengthSq() < 1e-6) dir.copy(camDir)
  dir.normalize()
  return castVoxel(solid, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, reach)
}
