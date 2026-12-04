/**
 * Parking 3D de la vue voiture : véhicules professionnels (CarModel, kit CC0, voir CarModel.tsx),
 * place au sol et batterie sous plancher colorées selon le risque de casse prédit.
 * Un clic (ou un tap) sur une voiture la sélectionne.
 */
import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, PerformanceMonitor, Preload } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { FailureRisk, PredictionResponse } from '../api/types'
import { fmtInt, riskMeta } from '../lib/health'
import { useAdaptiveQuality } from '../lib/adaptiveQuality'

import { shortName, type ModelKey, type Vehicle } from './fleet'
import { CAR_WIDTH, CarModel, carHeight, carLength } from './CarModel'

/** Hauteur de l'étiquette au-dessus d'une voiture. */
function labelHeight(model: ModelKey): number {
  return carHeight(model) + 0.95
}

/**
 * Ombre portée « pastille » sous chaque voiture : une texture dégradée partagée, sans passe de rendu en plus
 * (ContactShadows redessinait toute la flotte à chaque image, soit deux fois plus de triangles).
 */
const BLOB_SHADOW = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,0.85)')
  grad.addColorStop(0.55, 'rgba(0,0,0,0.55)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()

/** Emplacements : deux rangées de trois, voitures face à l'allée centrale. */
export function slotPosition(index: number): [number, number, number] {
  const col = index % 3
  const row = Math.floor(index / 3)
  return [(col - 1) * 6, 0, row === 0 ? -4.2 : 4.2]
}

interface CarProps {
  vehicle: Vehicle
  index: number
  prediction: PredictionResponse | undefined
  selected: boolean
  onSelect: (id: string) => void
}

function Car({ vehicle, index, prediction, selected, onSelect }: CarProps) {
  const length = carLength(vehicle.model)
  const [x, , z] = slotPosition(index)
  const facing = index < 3 ? 0 : Math.PI // les deux rangées regardent l'allée
  const group = useRef<THREE.Group>(null)
  const battery = useRef<THREE.MeshStandardMaterial>(null)
  const halo = useRef<THREE.MeshBasicMaterial>(null)
  const [hovered, setHovered] = useState(false)

  const risk: FailureRisk | null = prediction?.failure_risk ?? null
  // Une seule couleur par voiture : celle du risque de casse, comme dans la liste et la légende.
  const health = risk ? riskMeta(risk).color : '#5b6b86'

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    if (group.current) {
      const lift = selected ? 0.18 : hovered ? 0.1 : 0
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, lift, 6, delta)
    }
    const pulse = risk === 'High' ? 0.5 + 0.5 * Math.sin(t * 5) : 1
    if (battery.current) battery.current.emissiveIntensity = (selected ? 3.2 : 2.2) * (0.6 + 0.4 * pulse)
    if (halo.current) halo.current.opacity = THREE.MathUtils.damp(halo.current.opacity, selected ? 0.55 : hovered ? 0.42 : 0.28, 6, delta)
  })

  const select = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onSelect(vehicle.id)
  }

  return (
    <group position={[x, 0, z]} rotation-y={facing}>
      {/* Place colorée selon le risque de casse */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]}>
        <planeGeometry args={[CAR_WIDTH + 1.3, length + 1.3]} />
        <meshBasicMaterial ref={halo} color={health} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
        <planeGeometry args={[CAR_WIDTH + 0.5, length + 0.6]} />
        <meshBasicMaterial map={BLOB_SHADOW} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {selected && <SelectionRing radius={length / 2 + 0.9} />}

      <group ref={group}>
        {/* Boîte de clic invisible (aucun draw call) : le pointeur ne teste que 12 triangles par voiture
            au lieu des ≈ 25 000 du modèle, à chaque mouvement de souris. */}
        <mesh
          visible={false}
          position={[0, carHeight(vehicle.model) / 2, 0]}
          onClick={select}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHovered(true)
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            setHovered(false)
            document.body.style.cursor = ''
          }}
        >
          <boxGeometry args={[CAR_WIDTH, carHeight(vehicle.model), length]} />
        </mesh>
        <Suspense fallback={null}>
          <CarModel model={vehicle.model} paint={vehicle.paint} />
        </Suspense>
        {/* Batterie sous plancher : même couleur que la place */}
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[CAR_WIDTH - 0.6, 0.05, length - 1.4]} />
          <meshStandardMaterial ref={battery} color="#0a0e16" emissive={health} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      </group>

    </group>
  )
}

function SelectionRing({ radius }: { radius: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_, d) => {
    if (ref.current) ref.current.rotation.z += d * 0.6
  })
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
      <ringGeometry args={[radius, radius + 0.08, 64, 1, 0, Math.PI * 1.7]} />
      <meshBasicMaterial color="#38bdf8" toneMapped={false} transparent opacity={0.9} />
    </mesh>
  )
}

function ParkingLot() {
  const lines = useMemo(() => {
    const out: [number, number][] = []
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) out.push([(i - 1.5) * 6, row === 0 ? -4.2 : 4.2])
    return out
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.9} metalness={0.1} />
      </mesh>
      {lines.map(([x, z], i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0.006, z]}>
          <planeGeometry args={[0.1, 5.6]} />
          <meshBasicMaterial color="#2a3550" />
        </mesh>
      ))}
      {/* Marquage de l'allée centrale */}
      {[-6, -2, 2, 6].map((x) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x, 0.006, 0]}>
          <planeGeometry args={[1.6, 0.1]} />
          <meshBasicMaterial color="#1f2a40" />
        </mesh>
      ))}
    </group>
  )
}

const OVERVIEW_DIR = new THREE.Vector3(0, 0.68, 0.73).normalize()
const OVERVIEW_TARGET = new THREE.Vector3(0, 0.3, 0)

/**
 * Distance de la caméra pour que les six places et leurs étiquettes tiennent dans le cadre,
 * quelle que soit la forme de la zone 3D (large sur ordinateur, haute sur téléphone).
 */
function overviewDistance(aspect: number, fovDeg: number): number {
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  const tanH = tanV * aspect
  const fwd = OVERVIEW_DIR.clone().negate()
  const right = new THREE.Vector3().crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize()
  const up = new THREE.Vector3().crossVectors(right, fwd)
  const cam = new THREE.Vector3()
  const rel = new THREE.Vector3()
  const fits = (dist: number) => {
    cam.copy(OVERVIEW_TARGET).addScaledVector(OVERVIEW_DIR, dist)
    for (const x of [-7.7, 7.7])
      for (const z of [-7, 7])
        for (const y of [0, 2.6]) {
          rel.set(x, y, z).sub(cam)
          const depth = rel.dot(fwd)
          // Marges : un peu d'air sur les côtés, la place des étiquettes en haut et de la légende en bas.
          if (depth <= 0 || Math.abs(rel.dot(right)) > depth * tanH * 0.92 || Math.abs(rel.dot(up)) > depth * tanV * 0.8) return false
        }
    return true
  }
  let lo = 6
  let hi = 90
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) hi = mid
    else lo = mid
  }
  return hi
}

/** Cadre tout le parking, ou recadre sur le véhicule sélectionné (vol court), sans bloquer l'orbite ensuite. */
function CameraFocus({ target }: { target: [number, number, number] | null }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const flyUntil = useRef(0)
  const goal = useMemo(() => new THREE.Vector3(), [])
  const goalCam = useMemo(() => new THREE.Vector3(), [])
  const overview = useMemo(() => overviewDistance(size.width / size.height, camera.fov), [size.width, size.height, camera.fov])

  useEffect(() => {
    flyUntil.current = performance.now() + 1400
  }, [target, overview])

  useFrame((_, d) => {
    // Le brouillard suit la caméra : le parking reste net même vu de loin sur un écran étroit.
    const fog = scene.fog as THREE.Fog | null
    if (fog && controls) {
      const dist = camera.position.distanceTo(controls.target)
      fog.near = dist + 10
      fog.far = dist + 42
    }
    if (!controls || performance.now() > flyUntil.current) return
    const narrow = size.width < 640
    if (target) {
      goal.set(target[0], 0.8, target[2])
      const side = target[2] < 0 ? 1 : -1
      goalCam.set(target[0] + 2.6, narrow ? 8 : 5.4, target[2] + side * (narrow ? 11 : 7.6))
    } else {
      goal.copy(OVERVIEW_TARGET)
      goalCam.copy(OVERVIEW_TARGET).addScaledVector(OVERVIEW_DIR, overview)
    }
    const k = 1 - Math.exp(-4 * d)
    controls.target.lerp(goal, k)
    camera.position.lerp(goalCam, k)
    controls.update()
  })
  return null
}

/**
 * Place les étiquettes HTML (hors du canvas) au-dessus de chaque voiture, à chaque frame.
 * Remplace drei <Html>, qui plante au démontage du canvas avec React 19 (removeChild).
 */
function LabelProjector({ fleet, labels, selectedIndex }: { fleet: Vehicle[]; labels: MutableRefObject<(HTMLElement | null)[]>; selectedIndex: number }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    fleet.forEach((vehicle, i) => {
      const el = labels.current[i]
      if (!el) return
      const [x, , z] = slotPosition(i)
      v.set(x, labelHeight(vehicle.model), z).project(camera)
      // Un véhicule sélectionné : seule son étiquette reste, les voisines ne débordent plus dans le cadre.
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && (selectedIndex < 0 || selectedIndex === i)
      el.style.opacity = visible ? '1' : '0'
      el.style.pointerEvents = visible ? 'auto' : 'none'
      el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`
    })
  })
  return null
}

interface GarageSceneProps {
  fleet: Vehicle[]
  predictions: Record<string, PredictionResponse>
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export function GarageScene({ fleet, predictions, selectedId, onSelect }: GarageSceneProps) {
  const selectedIndex = fleet.findIndex((v) => v.id === selectedId)
  const target = selectedIndex >= 0 ? slotPosition(selectedIndex) : null
  const labels = useRef<(HTMLElement | null)[]>([])
  const quality = useAdaptiveQuality()

  return (
    <div className="relative h-full w-full overflow-hidden">
    <Canvas
      dpr={quality.dpr}
      camera={{ position: [0, 12.5, 15.5], fov: 42, near: 0.1, far: 200 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => onSelect(null)}
      className="h-full w-full touch-none"
    >
      <PerformanceMonitor {...quality.monitor} />
      <color attach="background" args={['#05070c']} />
      <fog attach="fog" args={['#05070c', 28, 60]} />
      <hemisphereLight args={['#9fb6d8', '#0b0f17', 0.55]} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} />
      <pointLight position={[-10, 5, 0]} intensity={30} color="#38bdf8" />
      <pointLight position={[10, 5, 0]} intensity={20} color="#a78bfa" />

      <Suspense fallback={null}>
        {/* Reflets de studio calculés une fois (aucun fichier) : la peinture vernie en a besoin. */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={2.2} position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[18, 6, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#9fc6ff" position={[-12, 4, 0]} rotation-y={Math.PI / 2} scale={[20, 3, 1]} />
          <Lightformer form="rect" intensity={1.0} color="#c9b8ff" position={[12, 4, 0]} rotation-y={-Math.PI / 2} scale={[20, 3, 1]} />
          <Lightformer form="ring" intensity={1.5} position={[0, 5, -14]} scale={6} />
        </Environment>
        <ParkingLot />
        {fleet.map((v, i) => (
          <Car key={v.id} vehicle={v} index={i} prediction={predictions[v.id]} selected={v.id === selectedId} onSelect={onSelect} />
        ))}
        {/* Compile les shaders et envoie les textures avant la première image : pas d'à-coup au premier rendu. */}
        <Preload all />
      </Suspense>

      <LabelProjector fleet={fleet} labels={labels} selectedIndex={selectedIndex} />
      <OrbitControls makeDefault enablePan={false} minDistance={6} maxDistance={80} minPolarAngle={0.25} maxPolarAngle={1.25} />
      <CameraFocus target={target} />

      {!quality.low && (
        <EffectComposer>
          <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.7} luminanceSmoothing={0.2} radius={0.6} />
          <Vignette eskil={false} offset={0.25} darkness={0.7} />
        </EffectComposer>
      )}
    </Canvas>
    {/* Étiquettes cliquables (accessibles au clavier et au tap), positionnées par LabelProjector */}
    <div className="pointer-events-none absolute inset-0">
      {fleet.map((vehicle, i) => {
        const p = predictions[vehicle.id]
        const selected = vehicle.id === selectedId
        return (
          <button
            key={vehicle.id}
            ref={(el) => {
              labels.current[i] = el
            }}
            type="button"
            onClick={() => onSelect(vehicle.id)}
            style={{ opacity: 0 }}
            className={`absolute left-0 top-0 whitespace-nowrap rounded-xl border px-2 py-1 text-center sm:px-3 sm:py-1.5 leading-tight backdrop-blur transition-[opacity,border-color,background-color] duration-200 ${
              selected ? 'border-accent/70 bg-ink-900/90' : 'border-ink-600/70 bg-ink-900/75 hover:border-accent/50'
            }`}
          >
            <span className="flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-100 sm:text-[13px]">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: p?.failure_risk ? riskMeta(p.failure_risk).color : '#5b6b86' }} />
              {/* Sur téléphone, trois étiquettes par rangée : un seul mot. */}
              <span className="sm:hidden">{shortName(vehicle).split(' ')[0]}</span>
              <span className="hidden sm:inline">{shortName(vehicle)}</span>
            </span>
            <span className="mt-0.5 hidden font-mono text-[11px] text-ink-300 sm:block">
              {p?.rul_cycles != null ? `${fmtInt.format(p.rul_cycles)} cycles de charge` : '…'}
            </span>
          </button>
        )
      })}
    </div>
    </div>
  )
}
