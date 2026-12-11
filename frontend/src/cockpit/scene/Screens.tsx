import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CLUSTER_H, CLUSTER_INFO, CLUSTER_W, makeCanvasTexture, paintCluster } from '../textures/painters'
import {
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
  type Tab,
} from '../textures/centerScreen'
import { RoundedBox } from '@react-three/drei'
import { useRuntime } from '../runtime'
import { useCabinMaterials } from './materials'
import { CHEMISTRIES, rangeFor, withChemistry, type PredictionInput } from '../../api/types'
import { CARS, isModified, withEnergy } from '../cars'

/** Taille de l'écran de gauche dans la scène, en mètres (46 × 18 cm avant le retour du 3/12). */
export const CLUSTER_WORLD = { w: 0.6, h: 0.26 }

interface ClusterProps {
  /** Un clic sur l'écran de gauche ramène le regard sur la route. */
  onLeaveFocus: () => void
}

/**
 * Écran de gauche, derrière le volant : la prédiction, en lecture seule.
 * Le survol de la durée de vie ouvre la bulle d'explication.
 */
export function Cluster({ onLeaveFocus }: ClusterProps) {
  const m = useCabinMaterials()
  const rt = useRuntime()
  const { ctx, texture } = useMemo(() => makeCanvasTexture(CLUSTER_W, CLUSTER_H), [])
  const last = useRef(0)
  useFrame((state) => {
    if (state.clock.elapsedTime - last.current < 1 / 24) return
    last.current = state.clock.elapsedTime
    const r = rt.current
    paintCluster(ctx, { prediction: r.prediction, replacement: r.replacement, carLabel: r.carLabel, mode: r.mode, info: r.info, power: r.power })
    texture.needsUpdate = true
  })
  const overInfo = (e: ThreeEvent<PointerEvent>) => {
    if (!e.uv || rt.current.power < 0.5) return false
    const x = e.uv.x * CLUSTER_W
    const y = (1 - e.uv.y) * CLUSTER_H
    return x >= CLUSTER_INFO.x0 && x <= CLUSTER_INFO.x1 && y >= CLUSTER_INFO.y0 && y <= CLUSTER_INFO.y1
  }
  const { w, h } = CLUSTER_WORLD
  return (
    <group position={[-0.37, 1.08, -0.98]} rotation-x={-0.15}>
      <mesh
        onPointerMove={(e) => {
          rt.current.info = overInfo(e)
        }}
        onPointerOut={() => {
          rt.current.info = false
        }}
        onPointerDown={(e) => {
          // Au doigt, pas de survol : un appui ouvre ou referme la bulle.
          if (e.pointerType !== 'mouse') rt.current.info = !rt.current.info && overInfo(e)
          onLeaveFocus()
        }}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} material={m.screenGlass} renderOrder={5} raycast={() => null}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh position={[0, 0, -0.006]} material={m.bezel}>
        <boxGeometry args={[w + 0.04, h + 0.03, 0.01]} />
      </mesh>
    </group>
  )
}

interface CenterScreenProps {
  input: PredictionInput
  onChange: (next: PredictionInput) => void
  /** Voiture choisie (indice dans CARS). */
  car: number
  onPickCar: (index: number) => void
  /** Le conducteur est penché vers l'écran : il devient manipulable. */
  focus: boolean
  onFocus: (focus: boolean) => void
}

/**
 * Écran de droite 4:3, du volant jusqu'au côté passager : choix de la voiture et réglages.
 * Dessiné en canvas et piloté par raycast (coordonnées UV -> zones de l'écran).
 * Un premier clic approche la caméra ; l'écran se manipule ensuite.
 */
export function CenterScreen({ input, onChange, car, onPickCar, focus, onFocus }: CenterScreenProps) {
  const m = useCabinMaterials()
  const rt = useRuntime()
  const { ctx, texture } = useMemo(() => makeCanvasTexture(SCREEN_W * SCREEN_DPR, SCREEN_H * SCREEN_DPR), [])
  const inputRef = useRef(input)
  inputRef.current = input
  const carRef = useRef(car)
  carRef.current = car
  const focusRef = useRef(focus)
  focusRef.current = focus
  const tab = useRef<Tab>('voiture')
  const active = useRef(-1)
  const last = useRef(0)
  const hover = useRef(false)

  const cursor = () => {
    document.body.style.cursor = hover.current && rt.current.power >= 0.5 ? (focusRef.current ? 'pointer' : 'zoom-in') : ''
  }
  useEffect(cursor, [focus]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    [],
  )

  useFrame((state) => {
    if (state.clock.elapsedTime - last.current < 1 / 30) return
    last.current = state.clock.elapsedTime
    paintBigScreen(ctx, {
      input: inputRef.current,
      power: rt.current.power,
      accent: rt.current.ledColor === '#000000' ? '#38bdf8' : rt.current.ledColor,
      active: active.current,
      tab: tab.current,
      car: carRef.current,
      modified: isModified(CARS[carRef.current], inputRef.current),
    })
    texture.needsUpdate = true
  })

  const apply = (hit: ScreenHit) => {
    const cur = inputRef.current
    if (!hit) return
    if (hit.kind === 'tab') tab.current = hit.tab
    else if (hit.kind === 'car') onPickCar(hit.index)
    else if (hit.kind === 'reset') onPickCar(carRef.current)
    else if (hit.kind === 'chemistry') onChange(withEnergy(withChemistry(cur, CHEMISTRIES[hit.index])))
    else if (hit.kind === 'slider') {
      const row = SLIDER_ROWS[hit.index]
      const r = rangeFor(row.key, cur.chemistry)
      const value = Number((Math.round((r.min + (r.max - r.min) * hit.frac) / r.step) * r.step).toFixed(4))
      if (sliderValue(cur, row.key) !== value) onChange(withEnergy({ ...cur, [row.key]: value }))
    }
  }

  const toPx = (e: ThreeEvent<PointerEvent>) => (e.uv ? { x: e.uv.x * SCREEN_W, y: (1 - e.uv.y) * SCREEN_H } : null)
  const { w, h } = SCREEN_WORLD

  return (
    <group position={[0.1, 0.91, -0.58]} rotation={[-0.08, -0.25, 0]}>
      <RoundedBox args={[w + 0.03, h + 0.03, 0.022]} radius={0.012} position={[0, 0, -0.013]} material={m.bezel} />
      <mesh
        onPointerDown={(e) => {
          if (rt.current.power < 0.5) return
          e.stopPropagation()
          // Premier clic : on s'approche. L'écran ne réagit qu'une fois la caméra penchée vers lui.
          if (!focusRef.current) {
            onFocus(true)
            return
          }
          ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
          const p = toPx(e)
          if (!p) return
          const hit = hitTest(p.x, p.y, tab.current)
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
          hover.current = true
          cursor()
        }}
        onPointerOut={() => {
          if (active.current < 0) rt.current.lookLocked = false
          hover.current = false
          cursor()
        }}
        onPointerLeave={() => {
          active.current = -1
          rt.current.lookLocked = false
        }}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.002]} material={m.screenGlass} renderOrder={5} raycast={() => null}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  )
}
