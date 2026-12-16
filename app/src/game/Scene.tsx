import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { Sky, Lights, Water, Lanterns, Waterfall, Fireflies, Rocks, setDayPhase } from './Sky'
import { WorldMesh } from './WorldMesh'
import { Flora } from './Flora'
import { LocalPlayer, RemotePlayer } from './PlayerRig'
import { PLAYERS, type PlayerId } from '../config'

if (typeof window !== 'undefined') {
  ;(window as unknown as { __tvPhase?: (p: number) => void }).__tvPhase = setDayPhase
}

export function Scene({ me }: { me: PlayerId }) {
  return (
    <Canvas
      dpr={[1, 1.8]}
      camera={{ position: [46, 26, 54], fov: 52, near: 0.1, far: 2000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor('#08060f')
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.18
      }}
    >
      <Sky />
      <Lights />
      <Water />
      <Lanterns />
      <Waterfall />
      <Fireflies />
      <Rocks />
      <WorldMesh />
      <Flora />
      <LocalPlayer cfg={PLAYERS[me]} />
      <RemotePlayer />
    </Canvas>
  )
}
