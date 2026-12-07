import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { FailureRisk } from '../../api/types'
import { darken, sohColor } from '../../lib/health'

/** Disposition du pack : modules alignés sur X, cellules en 2 rangées sur Z. */
const MODULES = 4
const CELLS_PER_ROW = 6
const ROWS = 2
const CELL = { w: 0.58, h: 1.25, d: 1.55 }
const CELL_GAP = 0.1
const ROW_GAP = 0.22
const MODULE_GAP = 0.55

const moduleWidth = CELLS_PER_ROW * CELL.w + (CELLS_PER_ROW - 1) * CELL_GAP
const packWidth = MODULES * moduleWidth + (MODULES - 1) * MODULE_GAP
const packDepth = ROWS * CELL.d + (ROWS - 1) * ROW_GAP
const TRAY = { w: packWidth + 1.2, h: 0.45, d: packDepth + 1.2 }

interface CellSpec {
  id: number
  position: [number, number, number]
  /** Écart déterministe de SOH par cellule (les cellules ne vieillissent pas toutes pareil). */
  offset: number
}

/** Pseudo-aléatoire déterministe pour des écarts stables entre rendus. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function buildCells(): CellSpec[] {
  const cells: CellSpec[] = []
  let id = 0
  for (let m = 0; m < MODULES; m++) {
    const mx = -packWidth / 2 + m * (moduleWidth + MODULE_GAP)
    for (let r = 0; r < ROWS; r++) {
      const z = -packDepth / 2 + CELL.d / 2 + r * (CELL.d + ROW_GAP)
      for (let c = 0; c < CELLS_PER_ROW; c++) {
        const x = mx + CELL.w / 2 + c * (CELL.w + CELL_GAP)
        // Les cellules centrales chauffent plus : légère pénalité au centre du pack.
        const centerPenalty = 1.2 * (1 - Math.abs(x) / (packWidth / 2))
        const offset = (hash01(id) - 0.5) * 5 - centerPenalty
        cells.push({ id, position: [x, TRAY.h / 2 + CELL.h / 2, z], offset })
        id++
      }
    }
  }
  return cells
}

const CELLS = buildCells()

interface BatteryPackProps {
  soh: number
  risk: FailureRisk | null
}

export function BatteryPack({ soh, risk }: BatteryPackProps) {
  const materials = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const alertLight = useRef<THREE.PointLight>(null)
  const intensity = useRef(1.1)

  const colors = useMemo(
    () =>
      CELLS.map((cell) => {
        const cellSoh = Math.max(55, Math.min(100, soh + cell.offset))
        const emissive = sohColor(cellSoh)
        return { emissive, base: darken(emissive, 0.62) }
      }),
    [soh],
  )

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const target = risk === 'High' ? 1.0 + 1.1 * (0.5 + 0.5 * Math.sin(t * 5.5)) : risk === 'Medium' ? 1.25 : 1.1
    intensity.current = THREE.MathUtils.damp(intensity.current, target, 8, delta)
    for (const mat of materials.current) {
      if (mat) mat.emissiveIntensity = intensity.current
    }
    if (alertLight.current) {
      const alertTarget = risk === 'High' ? 18 * (0.5 + 0.5 * Math.sin(t * 5.5)) : 0
      alertLight.current.intensity = THREE.MathUtils.damp(alertLight.current.intensity, alertTarget, 8, delta)
    }
  })

  return (
    <group>
      {/* Bac du pack */}
      <RoundedBox args={[TRAY.w, TRAY.h, TRAY.d]} radius={0.12} smoothness={4} position={[0, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#141b2a" metalness={0.75} roughness={0.35} />
        <Edges color="#2f4a6b" threshold={20} />
      </RoundedBox>

      {/* Rails de maintien entre modules */}
      {Array.from({ length: MODULES - 1 }, (_, i) => {
        const x = -packWidth / 2 + (i + 1) * moduleWidth + i * MODULE_GAP + MODULE_GAP / 2
        return (
          <mesh key={`rail-${i}`} position={[x, TRAY.h / 2 + 0.35, 0]}>
            <boxGeometry args={[0.16, 0.7, packDepth + 0.3]} />
            <meshStandardMaterial color="#1f2a3d" metalness={0.9} roughness={0.3} />
          </mesh>
        )
      })}

      {/* Barres omnibus (busbars) sur chaque rangée */}
      {Array.from({ length: ROWS }, (_, r) => {
        const z = -packDepth / 2 + CELL.d / 2 + r * (CELL.d + ROW_GAP)
        return (
          <mesh key={`bus-${r}`} position={[0, TRAY.h / 2 + CELL.h + 0.05, z]}>
            <boxGeometry args={[packWidth + 0.2, 0.06, 0.18]} />
            <meshStandardMaterial color="#c47a2c" metalness={1} roughness={0.25} />
          </mesh>
        )
      })}

      {/* Cellules */}
      {CELLS.map((cell, i) => (
        <RoundedBox
          key={cell.id}
          args={[CELL.w, CELL.h, CELL.d]}
          radius={0.05}
          smoothness={3}
          position={cell.position}
          castShadow
        >
          <meshStandardMaterial
            ref={(m) => {
              materials.current[i] = m
            }}
            color={colors[i].base}
            emissive={colors[i].emissive}
            emissiveIntensity={1.1}
            metalness={0.35}
            roughness={0.45}
            toneMapped={false}
          />
        </RoundedBox>
      ))}

      {/* Lumière d'alerte sous le pack (pulse quand le risque est élevé) */}
      <pointLight ref={alertLight} position={[0, -0.2, 0]} color="#ef4444" intensity={0} distance={14} decay={2} />
    </group>
  )
}

export const PACK_DIMENSIONS = { width: TRAY.w, depth: TRAY.d, height: TRAY.h + CELL.h }
