import { Suspense, type MutableRefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, Preload } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import type { PredictionInput } from '../../api/types'
import { RuntimeContext, type Runtime } from '../runtime'
import { Interior } from './Interior'
import { Road } from './Road'
import { World } from './World'
import { CenterScreen, Cluster } from './Screens'
import { Driver } from './Driver'
import { useAdaptiveQuality } from '../../lib/adaptiveQuality'


interface CockpitSceneProps {
  runtime: MutableRefObject<Runtime>
  input: PredictionInput
  onChange: (next: PredictionInput) => void
  /** Voiture choisie (indice dans CARS). */
  car: number
  onPickCar: (index: number) => void
  /** Vrai quand le conducteur est penché vers l'écran de droite. */
  focus: boolean
  onFocus: (focus: boolean) => void
}

export function CockpitScene({ runtime, input, onChange, car, onPickCar, focus, onFocus }: CockpitSceneProps) {
  const quality = useAdaptiveQuality()
  return (
    <Canvas
      dpr={quality.dpr}
      shadows="percentage"
      camera={{ position: [-0.32, 1.32, 0.5], fov: 55, near: 0.03, far: 700 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, powerPreference: 'high-performance' }}
      className="h-full w-full"
      // Un clic hors des écrans ramène le regard sur la route.
      onPointerMissed={() => onFocus(false)}
      // En développement seulement : accès à la scène depuis la console (captures, mise au point).
      onCreated={(state) => {
        if (import.meta.env.DEV) (window as unknown as { __cockpit?: unknown }).__cockpit = state
      }}
    >
      <PerformanceMonitor {...quality.monitor} />
      <RuntimeContext.Provider value={runtime}>
        <color attach="background" args={['#c4e2f2']} />
        <fog attach="fog" args={['#c4e2f2', 140, 700]} />

        {/* Éclairage de base : nuit urbaine */}
        <ambientLight intensity={0.05} />

        <Suspense fallback={null}>
          {/* L'environnement (reflets, lumière ambiante) vient du ciel photo : voir Sky dans World.tsx. */}
          <World />
          <Road />
          <Interior />
          <Cluster onLeaveFocus={() => onFocus(false)} />
          <Preload all />
        </Suspense>
        {/* Hors du Suspense : drei Html recrée sa racine DOM à chaque bascule de la frontière */}
        <CenterScreen input={input} onChange={onChange} car={car} onPickCar={onPickCar} focus={focus} onFocus={onFocus} />

        <Driver />

        {/* Mode léger (téléphone poussif) : ni anticrénelage du compositeur ni bloom. */}
        <EffectComposer multisampling={quality.low ? 0 : 4}>
          {/* Ombres de contact (occlusion ambiante) : creusent les jonctions planche, console, montants. */}
          {quality.low ? null : <N8AO halfRes quality="performance" aoRadius={0.3} distanceFalloff={0.8} intensity={2.2} />}
          {quality.low ? null : <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.6} />}
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.18} />
          <Vignette eskil={false} offset={0.3} darkness={0.45} />
          {/* Le compositeur coupe le tone mapping du renderer : on l'applique ici. */}
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </RuntimeContext.Provider>
    </Canvas>
  )
}
