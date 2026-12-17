import * as THREE from 'three'
import { B } from './blocks'

/** Translucent preview cube showing where a block will land. */
export function Ghost({ position }: { position: [number, number, number] | null }) {
  if (!position) return null
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1.02, 1.02, 1.02]} />
        <meshBasicMaterial color="#b7a4ff" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(1.02, 1.02, 1.02)]} />
        <lineBasicMaterial color="#e6dcff" transparent opacity={0.9} />
      </lineSegments>
    </group>
  )
}

export { B }
