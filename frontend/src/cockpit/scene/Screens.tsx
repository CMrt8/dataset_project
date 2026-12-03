import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { makeCanvasTexture, paintCluster, paintHud, type ScreenState } from '../textures/painters'
import {
  PRESETS,
  SCREEN_DPR,
  SCREEN_H,
  SCREEN_W,
  SCREEN_WORLD,
  SLIDER_ROWS,
  hitTest,
  paintBigScreen,
  sliderFrac,
  sliderValue,
  type ScreenHit,
} from '../textures/centerScreen'
import { RoundedBox } from '@react-three/drei'
import { useRuntime } from '../runtime'
import { useCabinMaterials } from './materials'
import { CHEMISTRIES, DEFAULT_INPUT, rangeFor, withChemistry, type PredictionInput } from '../../api/types'

function useScreenState(): () => ScreenState {
  const rt = useRuntime()
  return () => ({
    prediction: rt.current.prediction,
    chemistry: rt.current.chemistry,
    packKwh: rt.current.packKwh,
    tempC: rt.current.tempC,
    power: rt.current.power,
    speed: rt.current.speed,
    time: performance.now() / 1000,
  })
}

/** Combiné d'instruments derrière le volant. */
export function Cluster() {
  const m = useCabinMaterials()
  const { ctx, texture } = useMemo(() => makeCanvasTexture(1024, 400), [])
  const read = useScreenState()
  const last = useRef(0)
  useFrame((state) => {
    if (state.clock.elapsedTime - last.current < 1 / 24) return
    last.current = state.clock.elapsedTime
    paintCluster(ctx, read())
    texture.needsUpdate = true
  })
  return (
    <group position={[-0.37, 1.12, -0.98]} rotation-x={-0.15}>
      <mesh>
        <planeGeometry args={[0.46, 0.18]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} material={m.screenGlass} renderOrder={5}>
        <planeGeometry args={[0.46, 0.18]} />
      </mesh>
      <mesh position={[0, 0, -0.006]} material={m.pianoBlack}>
        <boxGeometry args={[0.5, 0.21, 0.01]} />
      </mesh>
    </group>
  )
}

/** HUD projeté devant le pare-brise, dans l'axe du conducteur. */
export function Hud() {
  const { ctx, texture } = useMemo(() => makeCanvasTexture(768, 320), [])
  const read = useScreenState()
  const last = useRef(0)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((state) => {
    if (mat.current) mat.current.opacity = 0.85 * Math.max(0, read().power - 0.35) / 0.65
    if (state.clock.elapsedTime - last.current < 1 / 20) return
    last.current = state.clock.elapsedTime
    paintHud(ctx, read())
    texture.needsUpdate = true
  })
  return (
    <mesh position={[-0.37, 1.27, -1.62]} rotation-x={-0.2} renderOrder={20}>
      <planeGeometry args={[0.5, 0.21]} />
      <meshBasicMaterial ref={mat} map={texture} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

interface CenterScreenProps {
  input: PredictionInput
  onChange: (next: PredictionInput) => void
  mode: 'mock' | 'api'
}

/**
 * Grand écran central 4:3 façon Tesla, du volant jusqu'au côté passager.
 * Dessiné en canvas et piloté par raycast (coordonnées UV -> zones de l'écran).
 */
export function CenterScreen({ input, onChange, mode }: CenterScreenProps) {
  const m = useCabinMaterials()
  const rt = useRuntime()
  const { ctx, texture } = useMemo(() => makeCanvasTexture(SCREEN_W * SCREEN_DPR, SCREEN_H * SCREEN_DPR), [])
  const inputRef = useRef(input)
  inputRef.current = input
  const active = useRef(-1)
  const last = useRef(0)

  useFrame((state) => {
    if (state.clock.elapsedTime - last.current < 1 / 30) return
    last.current = state.clock.elapsedTime
    paintBigScreen(ctx, {
      input: inputRef.current,
      prediction: rt.current.prediction,
      curve: rt.current.curve,
      power: rt.current.power,
      accent: rt.current.ledColor === '#000000' ? '#38bdf8' : rt.current.ledColor,
      active: active.current,
      mode,
    })
    texture.needsUpdate = true
  })

  const apply = (hit: ScreenHit) => {
    const cur = inputRef.current
    if (!hit) return
    if (hit.kind === 'chemistry') onChange(withChemistry(cur, CHEMISTRIES[hit.index]))
    else if (hit.kind === 'preset') onChange({ ...cur, ...PRESETS[hit.index].patch })
    else if (hit.kind === 'reset') onChange(DEFAULT_INPUT)
    else if (hit.kind === 'slider') {
      const row = SLIDER_ROWS[hit.index]
      const r = rangeFor(row.key, cur.chemistry)
      const value = Number((Math.round((r.min + (r.max - r.min) * hit.frac) / r.step) * r.step).toFixed(4))
      if (sliderValue(cur, row.key) !== value) onChange({ ...cur, [row.key]: value })
    }
  }

  const toPx = (e: ThreeEvent<PointerEvent>) => (e.uv ? { x: e.uv.x * SCREEN_W, y: (1 - e.uv.y) * SCREEN_H } : null)
  const { w, h } = SCREEN_WORLD

  return (
    <group position={[0.1, 0.91, -0.58]} rotation={[-0.08, -0.25, 0]}>
      <RoundedBox args={[w + 0.03, h + 0.03, 0.022]} radius={0.012} position={[0, 0, -0.013]} material={m.pianoBlack} />
      <mesh
        onPointerDown={(e) => {
          if (rt.current.power < 0.5) return
          e.stopPropagation()
          ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
          const p = toPx(e)
          if (!p) return
          const hit = hitTest(p.x, p.y)
          active.current = hit?.kind === 'slider' ? hit.index : -1
          apply(hit)
        }}
        onPointerMove={(e) => {
          if (active.current < 0) return
          const p = toPx(e)
          if (!p) return
          e.stopPropagation()
          apply({ kind: 'slider', index: active.current, frac: sliderFrac(p.x) })
        }}
        onPointerUp={(e) => {
          ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
          active.current = -1
        }}
        onPointerOver={() => {
          rt.current.lookLocked = true
        }}
        onPointerOut={() => {
          if (active.current < 0) rt.current.lookLocked = false
        }}
        onPointerLeave={() => {
          active.current = -1
          rt.current.lookLocked = false
        }}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} material={m.screenGlass} renderOrder={5}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  )
}
