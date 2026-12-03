/**
 * Parking 3D de la vue voiture : voitures procédurales (boîtes arrondies),
 * halo au sol et batterie sous plancher colorés selon le SOH prédit.
 * Un clic (ou un tap) sur une voiture la sélectionne.
 */
import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { FailureRisk, PredictionResponse } from '../api/types'
import { fmtInt, sohColor } from '../lib/health'

import type { BodyType, Vehicle } from './fleet'

/** Gabarits (mètres) : longueur, largeur, hauteur de caisse, habitacle. */
const BODY: Record<BodyType, { L: number; W: number; H: number; cabinL: number; cabinH: number; cabinZ: number }> = {
  citadine: { L: 3.7, W: 1.75, H: 0.72, cabinL: 2.0, cabinH: 0.62, cabinZ: -0.15 },
  berline: { L: 4.7, W: 1.86, H: 0.66, cabinL: 2.5, cabinH: 0.56, cabinZ: -0.2 },
  suv: { L: 4.8, W: 1.95, H: 0.92, cabinL: 2.9, cabinH: 0.68, cabinZ: -0.3 },
  utilitaire: { L: 5.3, W: 2.0, H: 1.0, cabinL: 3.9, cabinH: 1.1, cabinZ: -0.55 },
}

const WHEEL_R = 0.36
const FLOOR_Y = 0.3

/** Hauteur de l'étiquette au-dessus d'une voiture. */
function labelHeight(body: BodyType): number {
  const d = BODY[body]
  return FLOOR_Y + d.H + d.cabinH + 0.75
}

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
  const dims = BODY[vehicle.body]
  const [x, , z] = slotPosition(index)
  const facing = index < 3 ? 0 : Math.PI // les deux rangées regardent l'allée
  const group = useRef<THREE.Group>(null)
  const battery = useRef<THREE.MeshStandardMaterial>(null)
  const halo = useRef<THREE.MeshBasicMaterial>(null)
  const [hovered, setHovered] = useState(false)

  const soh = prediction?.soh_pct ?? null
  const risk: FailureRisk | null = prediction?.failure_risk ?? null
  const health = soh === null ? '#5b6b86' : sohColor(soh)

  const paint = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: vehicle.paint, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15 }),
    [vehicle.paint],
  )
  useEffect(() => () => paint.dispose(), [paint])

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

  const wheels: [number, number][] = [
    [dims.W / 2 - 0.12, dims.L / 2 - 0.85],
    [-dims.W / 2 + 0.12, dims.L / 2 - 0.85],
    [dims.W / 2 - 0.12, -dims.L / 2 + 0.8],
    [-dims.W / 2 + 0.12, -dims.L / 2 + 0.8],
  ]

  return (
    <group position={[x, 0, z]} rotation-y={facing}>
      {/* Halo de santé au sol */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]}>
        <planeGeometry args={[dims.W + 1.3, dims.L + 1.3]} />
        <meshBasicMaterial ref={halo} color={health} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {selected && <SelectionRing radius={Math.max(dims.L, dims.W) / 2 + 0.9} />}

      <group
        ref={group}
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
        {/* Caisse */}
        <RoundedBox args={[dims.W, dims.H, dims.L]} radius={0.16} smoothness={3} position={[0, FLOOR_Y + dims.H / 2, 0]} material={paint} castShadow />
        {/* Habitacle vitré */}
        <RoundedBox args={[dims.W - 0.18, dims.cabinH, dims.cabinL]} radius={0.14} smoothness={3} position={[0, FLOOR_Y + dims.H + dims.cabinH / 2 - 0.04, dims.cabinZ]} castShadow>
          <meshPhysicalMaterial color="#0b1220" metalness={0.2} roughness={0.08} clearcoat={1} />
        </RoundedBox>
        {/* Batterie sous plancher : la couleur suit le SOH */}
        <mesh position={[0, FLOOR_Y - 0.06, 0]}>
          <boxGeometry args={[dims.W - 0.35, 0.09, dims.L - 1.3]} />
          <meshStandardMaterial ref={battery} color="#0a0e16" emissive={health} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        {/* Phares et feux */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * (dims.W / 2 - 0.3), FLOOR_Y + dims.H * 0.62, dims.L / 2 + 0.005]}>
              <boxGeometry args={[0.36, 0.09, 0.02]} />
              <meshBasicMaterial color="#e8f4ff" toneMapped={false} />
            </mesh>
            <mesh position={[s * (dims.W / 2 - 0.28), FLOOR_Y + dims.H * 0.7, -dims.L / 2 - 0.005]}>
              <boxGeometry args={[0.4, 0.08, 0.02]} />
              <meshBasicMaterial color="#ff2a2a" toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* Roues */}
        {wheels.map(([wx, wz], i) => (
          <mesh key={i} position={[wx, WHEEL_R, wz]} rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.26, 24]} />
            <meshStandardMaterial color="#0d0f13" roughness={0.85} />
          </mesh>
        ))}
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
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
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

/** Recadre la caméra sur la voiture sélectionnée (vol court), sans bloquer l'orbite ensuite. */
function CameraFocus({ target }: { target: [number, number, number] | null }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const flyUntil = useRef(0)
  const goal = useMemo(() => new THREE.Vector3(), [])
  const goalCam = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    flyUntil.current = performance.now() + 1400
  }, [target])

  useFrame((_, d) => {
    if (!controls || performance.now() > flyUntil.current) return
    const narrow = size.width < 640
    if (target) {
      goal.set(target[0], 0.8, target[2])
      const side = target[2] < 0 ? 1 : -1
      goalCam.set(target[0] + 3.5, narrow ? 9 : 6.5, target[2] + side * (narrow ? 12 : 9))
    } else {
      goal.set(0, 0, 0)
      goalCam.set(0, narrow ? 24 : 12.5, narrow ? 24 : 15.5)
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
function LabelProjector({ fleet, labels }: { fleet: Vehicle[]; labels: MutableRefObject<(HTMLElement | null)[]> }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    fleet.forEach((vehicle, i) => {
      const el = labels.current[i]
      if (!el) return
      const [x, , z] = slotPosition(i)
      v.set(x, labelHeight(vehicle.body), z).project(camera)
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
      el.style.opacity = visible ? '1' : '0'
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

  return (
    <div className="relative h-full w-full overflow-hidden">
    <Canvas
      dpr={[1, 1.5]}
      shadows
      camera={{ position: [0, 12.5, 15.5], fov: 42, near: 0.1, far: 200 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => onSelect(null)}
      className="h-full w-full touch-none"
    >
      <color attach="background" args={['#05070c']} />
      <fog attach="fog" args={['#05070c', 28, 60]} />
      <hemisphereLight args={['#9fb6d8', '#0b0f17', 0.55]} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={12} shadow-camera-bottom={-12} />
      <pointLight position={[-10, 5, 0]} intensity={30} color="#38bdf8" />
      <pointLight position={[10, 5, 0]} intensity={20} color="#a78bfa" />

      <Suspense fallback={null}>
        <ParkingLot />
        {fleet.map((v, i) => (
          <Car key={v.id} vehicle={v} index={i} prediction={predictions[v.id]} selected={v.id === selectedId} onSelect={onSelect} />
        ))}
        <ContactShadows position={[0, 0.01, 0]} opacity={0.6} scale={40} blur={2.2} far={4} />
      </Suspense>

      <LabelProjector fleet={fleet} labels={labels} />
      <OrbitControls makeDefault enablePan={false} minDistance={6} maxDistance={40} minPolarAngle={0.25} maxPolarAngle={1.25} />
      <CameraFocus target={target} />

      <EffectComposer>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.7} luminanceSmoothing={0.2} radius={0.6} />
        <Vignette eskil={false} offset={0.25} darkness={0.7} />
      </EffectComposer>
    </Canvas>
    {/* Étiquettes cliquables (accessibles au clavier et au tap), positionnées par LabelProjector */}
    <div className="pointer-events-none absolute inset-0">
      {fleet.map((vehicle, i) => {
        const p = predictions[vehicle.id]
        const soh = p?.soh_pct ?? null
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
            className={`pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-left font-mono text-[10px] leading-tight backdrop-blur transition-colors ${
              selected ? 'border-accent/70 bg-ink-900/90 text-ink-100' : 'border-ink-600/70 bg-ink-900/70 text-ink-200 hover:border-accent/50'
            }`}
          >
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: soh === null ? '#5b6b86' : sohColor(soh) }} />
            {vehicle.id}
            <span className="ml-1.5 hidden text-ink-400 sm:inline">{p?.rul_cycles != null ? `${fmtInt.format(p.rul_cycles)} cyc.` : '…'}</span>
          </button>
        )
      })}
    </div>
    </div>
  )
}
