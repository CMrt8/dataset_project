import { Suspense, type MutableRefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { PredictionInput } from '../../api/types'
import { RuntimeContext, type Runtime } from '../runtime'
import { Interior } from './Interior'
import { Road } from './Road'
import { World } from './World'
import { CenterScreen, Cluster, Hud } from './Screens'
import { Driver } from './Driver'

interface CockpitSceneProps {
  runtime: MutableRefObject<Runtime>
  input: PredictionInput
  onChange: (next: PredictionInput) => void
  mode: 'mock' | 'api'
}

export function CockpitScene({ runtime, input, onChange, mode }: CockpitSceneProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [-0.32, 1.32, 0.5], fov: 55, near: 0.03, far: 700 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <RuntimeContext.Provider value={runtime}>
        <color attach="background" args={['#c4e2f2']} />
        <fog attach="fog" args={['#c4e2f2', 140, 700]} />

        {/* Éclairage de base : nuit urbaine */}
        <ambientLight intensity={0.05} />

        <Suspense fallback={null}>
          {/* Environnement procédural : ciel sombre + quelques sources chaudes pour les reflets */}
          <Environment resolution={256} frames={1} background={false}>
            <color attach="background" args={['#06080d']} />
            <Lightformer form="rect" intensity={0.35} color="#223052" position={[0, 12, 0]} scale={[60, 60, 1]} rotation-x={Math.PI / 2} />
            <Lightformer form="rect" intensity={2.5} color="#ffd59a" position={[-8, 8, -20]} scale={[2, 0.4, 1]} />
            <Lightformer form="rect" intensity={2.5} color="#ffd59a" position={[8, 8, -40]} scale={[2, 0.4, 1]} />
            <Lightformer form="rect" intensity={1.2} color="#ffd59a" position={[-8, 8, -70]} scale={[2, 0.4, 1]} />
            <Lightformer form="rect" intensity={0.4} color="#cfe3ff" position={[0, 8, 30]} scale={[30, 8, 1]} />
          </Environment>

          <World />
          <Road />
          <Interior />
          <Cluster />
          <Hud />
        </Suspense>
        {/* Hors du Suspense : drei Html recrée sa racine DOM à chaque bascule de la frontière */}
        <CenterScreen input={input} onChange={onChange} mode={mode} />

        <Driver />

        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.6} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.18} />
          <Vignette eskil={false} offset={0.3} darkness={0.45} />
          {/* Le compositeur coupe le tone mapping du renderer : on l'applique ici. */}
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </RuntimeContext.Provider>
    </Canvas>
  )
}
