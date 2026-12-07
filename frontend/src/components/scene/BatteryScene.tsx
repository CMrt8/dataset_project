import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, Float, Grid, Sparkles } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { FailureRisk } from '../../api/types'
import { BatteryPack } from './BatteryPack'
import { CameraRig } from './CameraRig'

interface BatterySceneProps {
  soh: number
  risk: FailureRisk | null
  onArrived?: () => void
}

export function BatteryScene({ soh, risk, onArrived }: BatterySceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      shadows
      camera={{ position: [-4, 26, 42], fov: 38, near: 0.1, far: 200 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <color attach="background" args={['#05070c']} />
      <fog attach="fog" args={['#05070c', 30, 70]} />

      <ambientLight intensity={0.3} />
      <directionalLight
        position={[10, 14, 8]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
      />
      <pointLight position={[-12, 6, -8]} intensity={40} color="#38bdf8" />
      <pointLight position={[12, 4, 10]} intensity={25} color="#a78bfa" />

      <Suspense fallback={null}>
        <Float speed={1.1} rotationIntensity={0.04} floatIntensity={0.25}>
          <BatteryPack soh={soh} risk={risk} />
        </Float>
        <ContactShadows position={[0, -0.3, 0]} opacity={0.55} scale={40} blur={2.4} far={6} color="#000000" />
        <Grid
          position={[0, -0.32, 0]}
          args={[60, 60]}
          cellSize={1}
          cellThickness={0.6}
          cellColor="#172033"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#223050"
          fadeDistance={45}
          fadeStrength={1.5}
          infiniteGrid
        />
        <Sparkles count={140} scale={[36, 10, 20]} position={[0, 3, 0]} size={2.2} speed={0.25} color="#7dd3fc" opacity={0.45} />
      </Suspense>

      <CameraRig onArrived={onArrived} />

      <EffectComposer>
        <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.62} luminanceSmoothing={0.25} radius={0.7} />
        <Vignette eskil={false} offset={0.22} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  )
}
