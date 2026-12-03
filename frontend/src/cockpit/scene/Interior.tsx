import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { useCabinMaterials } from './materials'
import { useRuntime } from '../runtime'

/** Pièce extrudée depuis une forme en plan (x, profondeur) ; l'épaisseur devient la hauteur. */
function PlanExtrude({
  shape,
  height,
  bevel = 0.03,
  position,
  material,
}: {
  shape: THREE.Shape
  height: number
  bevel?: number
  position: [number, number, number]
  material: THREE.Material
}) {
  const geometry = useMemo(
    () =>
      new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 5,
        curveSegments: 24,
      }),
    [shape, height, bevel],
  )
  return <mesh geometry={geometry} material={material} position={position} rotation-x={-Math.PI / 2} />
}

function useShapes() {
  return useMemo(() => {
    const upper = new THREE.Shape()
    upper.moveTo(-1.1, 0)
    upper.lineTo(-1.1, 0.3)
    upper.quadraticCurveTo(-0.6, 0.46, 0, 0.48)
    upper.quadraticCurveTo(0.6, 0.46, 1.1, 0.3)
    upper.lineTo(1.1, 0)
    upper.closePath()

    const lower = new THREE.Shape()
    lower.moveTo(-1.1, 0)
    lower.lineTo(-1.1, 0.42)
    lower.quadraticCurveTo(0, 0.52, 1.1, 0.42)
    lower.lineTo(1.1, 0)
    lower.closePath()
    return { upper, lower }
  }, [])
}

function pillarQuaternion(from: THREE.Vector3, to: THREE.Vector3) {
  const dir = to.clone().sub(from).normalize()
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
}

export function Interior() {
  const m = useCabinMaterials()
  const { upper, lower } = useShapes()

  const pillars = useMemo(() => {
    const mk = (sx: number) => {
      const a = new THREE.Vector3(sx * 1.16, 0.96, -1.12)
      const b = new THREE.Vector3(sx * 1.02, 1.66, -1.74)
      return { pos: a.clone().lerp(b, 0.5), quat: pillarQuaternion(a, b), len: a.distanceTo(b) + 0.1 }
    }
    return [mk(-1), mk(1)]
  }, [])

  const ledCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.08, 0.805, -0.69),
        new THREE.Vector3(-0.55, 0.805, -0.7),
        new THREE.Vector3(0, 0.805, -0.705),
        new THREE.Vector3(0.55, 0.805, -0.7),
        new THREE.Vector3(1.08, 0.805, -0.69),
      ]),
    [],
  )
  const trimCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.08, 0.775, -0.675),
        new THREE.Vector3(0, 0.775, -0.69),
        new THREE.Vector3(1.08, 0.775, -0.675),
      ]),
    [],
  )

  return (
    <group>
      {/* Tableau de bord */}
      <PlanExtrude shape={upper} height={0.09} position={[0, 0.8, -0.72]} material={m.softTouch} />
      <PlanExtrude shape={lower} height={0.36} bevel={0.02} position={[0, 0.44, -0.66]} material={m.lowerDash} />
      {/* Auvent sous le pare-brise */}
      <mesh position={[0, 0.955, -1.2]} material={m.softTouch}>
        <boxGeometry args={[2.3, 0.07, 0.12]} />
      </mesh>
      {/* Liseré aluminium brossé */}
      <mesh material={m.aluminium}>
        <tubeGeometry args={[trimCurve, 48, 0.008, 10, false]} />
      </mesh>
      {/* Bandeau LED d'ambiance */}
      <AmbientStrip curve={ledCurve} />

      {/* Boîte à gants laquée */}
      <RoundedBox args={[0.72, 0.22, 0.05]} radius={0.015} position={[0.6, 0.56, -0.66]} material={m.pianoBlack} />
      {/* Aérateurs */}
      {[-0.95, 0.2, 0.95].map((x) => (
        <group key={x} position={[x, 0.72, -0.655]}>
          <RoundedBox args={[0.16, 0.07, 0.03]} radius={0.01} material={m.pianoBlack} />
          {[-0.02, 0, 0.02].map((y) => (
            <mesh key={y} position={[0, y, 0.012]} material={m.aluminium}>
              <boxGeometry args={[0.14, 0.006, 0.004]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Casquette du combiné et socle qui le relie à la planche */}
      <group position={[-0.37, 1.14, -0.98]}>
        <RoundedBox args={[0.54, 0.26, 0.22]} radius={0.03} position={[0, -0.13, -0.06]} material={m.lowerDash} />
        <RoundedBox args={[0.52, 0.035, 0.26]} radius={0.015} position={[0, 0.085, -0.07]} material={m.softTouch} />
        <RoundedBox args={[0.5, 0.2, 0.12]} radius={0.02} position={[0, -0.04, -0.08]} material={m.lowerDash} />
      </group>

      <SteeringWheel />

      {/* Capot : peinture métallisée qui accroche les lampadaires */}
      <mesh position={[0, 0.84, -2.05]} rotation-x={0.07} material={m.paint}>
        <boxGeometry args={[2.5, 0.06, 1.7]} />
      </mesh>
      {/* Essuie-glaces repliés */}
      {[-0.55, 0.35].map((x) => (
        <mesh key={x} position={[x, 0.93, -1.3]} rotation-y={0.12} material={m.lowerDash}>
          <boxGeometry args={[0.62, 0.015, 0.02]} />
        </mesh>
      ))}
      {/* Pare-brise */}
      <mesh position={[0, 1.305, -1.445]} rotation-x={-0.718} material={m.glass} renderOrder={10}>
        <planeGeometry args={[2.36, 0.84]} />
      </mesh>
      {/* Montants A */}
      {pillars.map((p, i) => (
        <mesh key={i} position={p.pos} quaternion={p.quat} material={m.lowerDash}>
          <capsuleGeometry args={[0.045, p.len - 0.09, 6, 12]} />
        </mesh>
      ))}
      {/* Pavillon et traverse */}
      <mesh position={[0, 1.7, -0.5]} material={m.headliner}>
        <boxGeometry args={[2.3, 0.06, 2.6]} />
      </mesh>
      <mesh position={[0, 1.66, -1.7]} rotation-x={0.55} material={m.lowerDash}>
        <boxGeometry args={[2.3, 0.1, 0.16]} />
      </mesh>
      {/* Rétroviseur */}
      <group position={[0, 1.5, -1.42]}>
        <mesh position={[0, 0.08, -0.02]} material={m.pianoBlack}>
          <cylinderGeometry args={[0.012, 0.012, 0.16, 8]} />
        </mesh>
        <RoundedBox args={[0.24, 0.07, 0.022]} radius={0.01} rotation-x={-0.1} material={m.pianoBlack} />
        <mesh position={[0, 0, 0.014]} rotation-x={-0.1} material={m.mirror}>
          <planeGeometry args={[0.22, 0.055]} />
        </mesh>
      </group>

      {/* Portes, accoudoirs, vitres latérales */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 1.18, 0.66, -0.3]} material={m.lowerDash}>
            <boxGeometry args={[0.08, 0.92, 1.9]} />
          </mesh>
          <RoundedBox args={[0.16, 0.06, 0.55]} radius={0.02} position={[s * 1.1, 0.7, -0.15]} material={m.leather} />
          <mesh position={[s * 1.17, 1.0, -0.2]} material={m.softTouch}>
            <boxGeometry args={[0.06, 0.08, 1.7]} />
          </mesh>
          <mesh position={[s * 1.16, 1.36, -0.35]} rotation-y={Math.PI / 2} material={m.glass} renderOrder={10}>
            <planeGeometry args={[1.5, 0.62]} />
          </mesh>
          <mesh position={[s * 1.16, 1.62, -0.35]} material={m.lowerDash}>
            <boxGeometry args={[0.08, 0.1, 1.9]} />
          </mesh>
          {/* LED de porte */}
          <mesh position={[s * 1.135, 1.045, -0.2]}>
            <boxGeometry args={[0.006, 0.006, 1.6]} />
            <LedMaterial />
          </mesh>
        </group>
      ))}

      {/* Console centrale */}
      <RoundedBox args={[0.38, 0.16, 1.25]} radius={0.03} position={[0, 0.5, -0.05]} material={m.lowerDash} />
      <mesh position={[0, 0.582, -0.05]} material={m.pianoBlack}>
        <boxGeometry args={[0.3, 0.004, 1.1]} />
      </mesh>
      <mesh position={[0, 0.6, -0.3]} material={m.aluminium}>
        <cylinderGeometry args={[0.045, 0.045, 0.03, 32]} />
      </mesh>
      <RoundedBox args={[0.26, 0.05, 0.2]} radius={0.02} position={[0, 0.6, 0.12]} material={m.leather} />

      {/* Siège passager */}
      <group position={[0.4, 0, 0.35]}>
        <RoundedBox args={[0.52, 0.2, 0.56]} radius={0.05} position={[0, 0.46, 0]} material={m.leather} />
        <RoundedBox args={[0.52, 0.7, 0.18]} radius={0.05} position={[0, 0.86, 0.26]} rotation-x={-0.15} material={m.leather} />
        <RoundedBox args={[0.28, 0.16, 0.12]} radius={0.04} position={[0, 1.3, 0.33]} material={m.leather} />
      </group>
      {/* Plancher */}
      <mesh position={[0, 0.3, -0.2]} rotation-x={-Math.PI / 2} material={m.headliner}>
        <planeGeometry args={[2.3, 2.6]} />
      </mesh>
    </group>
  )
}

/** Matériau émissif qui suit la couleur LED du runtime. */
function LedMaterial() {
  const rt = useRuntime()
  const ref = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    if (!ref.current) return
    ref.current.emissive.set(rt.current.ledColor)
    ref.current.emissiveIntensity = 2.6 * rt.current.power
  })
  return <meshStandardMaterial ref={ref} color="#000" emissive="#000" emissiveIntensity={0} toneMapped={false} />
}

function AmbientStrip({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const rt = useRuntime()
  const light = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (!light.current) return
    light.current.color.set(rt.current.ledColor)
    light.current.intensity = 0.35 * rt.current.power
  })
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 64, 0.0045, 8, false]} />
        <LedMaterial />
      </mesh>
      <pointLight ref={light} position={[0, 0.76, -0.62]} distance={2.4} decay={2} intensity={0} />
    </group>
  )
}

function SteeringWheel() {
  const m = useCabinMaterials()
  const group = useRef<THREE.Group>(null)
  const rt = useRuntime()
  useFrame((state) => {
    if (!group.current) return
    const t = state.clock.elapsedTime
    const moving = rt.current.speed / 90
    group.current.rotation.z = Math.sin(t * 0.7) * 0.035 * moving + Math.sin(t * 2.3) * 0.006 * moving
  })
  return (
    <group position={[-0.37, 0.84, -0.52]} rotation-x={-0.45}>
      <group ref={group}>
        <mesh material={m.leather}>
          <torusGeometry args={[0.185, 0.023, 24, 72]} />
        </mesh>
        {/* Branches */}
        <mesh position={[-0.1, 0, 0]} material={m.pianoBlack}>
          <boxGeometry args={[0.15, 0.032, 0.026]} />
        </mesh>
        <mesh position={[0.1, 0, 0]} material={m.pianoBlack}>
          <boxGeometry args={[0.15, 0.032, 0.026]} />
        </mesh>
        <mesh position={[0, -0.1, 0]} material={m.pianoBlack}>
          <boxGeometry args={[0.03, 0.14, 0.026]} />
        </mesh>
        {/* Moyeu et airbag */}
        <RoundedBox args={[0.15, 0.11, 0.05]} radius={0.02} material={m.leather} />
        <mesh position={[0, 0, 0.026]} material={m.aluminium}>
          <ringGeometry args={[0.022, 0.03, 32]} />
        </mesh>
        {/* Commandes au volant */}
        {[-0.085, 0.085].map((x) => (
          <group key={x} position={[x, 0.01, 0.015]}>
            <RoundedBox args={[0.035, 0.05, 0.012]} radius={0.004} material={m.pianoBlack} />
            <mesh position={[0, 0, 0.007]} material={m.aluminium}>
              <cylinderGeometry args={[0.01, 0.01, 0.004, 16]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Colonne de direction */}
      <mesh position={[0, -0.06, -0.2]} rotation-x={Math.PI / 2} material={m.lowerDash}>
        <cylinderGeometry args={[0.035, 0.045, 0.4, 24]} />
      </mesh>
      {/* Commodos */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.1, -0.02, -0.14]} rotation-z={s * 0.25} material={m.lowerDash}>
          <capsuleGeometry args={[0.012, 0.09, 4, 10]} />
        </mesh>
      ))}
    </group>
  )
}
