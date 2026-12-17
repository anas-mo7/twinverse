import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { Sky, Lights, Water, Lanterns, Waterfall, Fireflies, Rocks, setDayPhase } from './Sky'
import { Chunks } from './Chunks'
import { Underwater } from './Underwater'
import { Flora } from './Flora'
import { LocalPlayer, RemotePlayer } from './PlayerRig'
import { Chips, MiningOverlay } from './Mining'
import { PLAYERS, type PlayerId } from '../config'
import { useStore } from '../state/store'

if (typeof window !== 'undefined') {
  ;(window as unknown as { __tvPhase?: (p: number) => void }).__tvPhase = setDayPhase
}

export function Scene({ me }: { me: PlayerId }) {
  const quality = useStore((s) => s.quality)
  return (
    <Canvas
      dpr={quality === 'high' ? [1, 1.6] : [1, 1]}
      camera={{ position: [46, 26, 54], fov: 52, near: 0.1, far: 2000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        ;(window as unknown as { __tvGL?: THREE.WebGLRenderer }).__tvGL = gl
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
      {quality === 'high' && <Fireflies />}
      <Rocks />
      <Chunks />
      <Underwater />
      <Flora />
      <LocalPlayer cfg={PLAYERS[me]} />
      <RemotePlayer />
      <MiningOverlay />
      <Chips />
    </Canvas>
  )
}
