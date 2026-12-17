import { useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { water } from './water'

const DEEP = new THREE.Color('#0b3f5c')

/** Under the surface: tint the fog and pull the draw distance in. */
export function Underwater() {
  const { scene } = useThree()
  const saved = useRef<THREE.Fog | THREE.FogExp2 | null>(null)
  const on = useRef(false)

  useFrame(() => {
    if (water.headUnder === on.current) return
    on.current = water.headUnder
    if (water.headUnder) {
      const f = scene.fog as THREE.Fog | THREE.FogExp2 | null
      if (f) {
        saved.current = f
        if ((f as THREE.Fog).isFog) {
          ;(f as THREE.Fog).color.copy(DEEP)
          ;(f as THREE.Fog).near = 0.5
          ;(f as THREE.Fog).far = 22
        } else {
          ;(f as THREE.FogExp2).color.copy(DEEP)
          ;(f as THREE.FogExp2).density = 0.11
        }
      }
    } else if (saved.current) {
      const f = saved.current
      if ((f as THREE.Fog).isFog) {
        ;(f as THREE.Fog).near = 12
        ;(f as THREE.Fog).far = 240
      } else {
        ;(f as THREE.FogExp2).density = 0.0075
      }
      saved.current = null
    }
  })

  return null
}
