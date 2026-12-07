import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { makeRoadTexture } from '../textures/painters'
import { useRuntime } from '../runtime'
import { PALETTE as P, darkness, triColor, triNum } from '../world'
import { LOOP } from './World'

const LAMP_SPACING = 35
const LAMP_COUNT = Math.floor(LOOP / LAMP_SPACING) // par côté
const LAMP_X = 5.6
const LAMP_H = 8

/** km/h -> m/s */
const ms = (kmh: number) => kmh / 3.6

type ReflectorMat = THREE.MeshStandardMaterial & { mirror: number }

/** Asphalte « asphalt_02 » (Rob Tuytel, Poly Haven, CC0) : relief et rugosité, 4 m par tuile ; le marquage reste peint. */
const ASPHALT_TILE = 4

export function Road() {
  const rt = useRuntime()
  const asphalt = useTexture({
    diff: '/cockpit/textures/asphalt_02_diff.jpg',
    normalMap: '/cockpit/textures/asphalt_02_nor.jpg',
    roughnessMap: '/cockpit/textures/asphalt_02_rough.jpg',
  })
  const roadTex = useMemo(() => makeRoadTexture(asphalt.diff.image as CanvasImageSource), [asphalt.diff])
  const relief = useMemo(() => {
    const ts = [asphalt.normalMap, asphalt.roughnessMap]
    for (const t of ts) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(8 / ASPHALT_TILE, 480 / ASPHALT_TILE)
      t.anisotropy = 8
    }
    return ts
  }, [asphalt])
  const mat = useRef<ReflectorMat>(null)

  useFrame((_, delta) => {
    const dz = ms(rt.current.speed) * delta
    roadTex.offset.y += dz / 8
    for (const t of relief) t.offset.y += dz / ASPHALT_TILE
    const m = mat.current
    if (m) {
      const w = rt.current.world
      triColor(m.color, P.road, w)
      m.mirror = triNum(P.roadMirror, w)
    }
  })

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -200]}>
        <planeGeometry args={[8, 480]} />
        <MeshReflectorMaterial
          ref={mat as never}
          map={roadTex}
          normalMap={asphalt.normalMap}
          normalScale={[0.6, 0.6] as never}
          roughnessMap={asphalt.roughnessMap}
          color="#6c727c"
          roughness={1}
          metalness={0.05}
          mirror={0.05}
          blur={[400, 120]}
          resolution={512}
          mixBlur={1}
          mixStrength={1.1}
          depthScale={0.8}
          minDepthThreshold={0.6}
          maxDepthThreshold={1.6}
        />
      </mesh>
      <StreetLamps />
      <Headlights />
    </group>
  )
}

/** Lampadaires instanciés défilant avec la route ; 4 vraies sources affectées aux plus proches, allumées quand il fait sombre. */
function StreetLamps() {
  const rt = useRuntime()
  const poles = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const arms = useRef<THREE.InstancedMesh>(null)
  const headMat = useRef<THREE.MeshStandardMaterial>(null)
  const lights = useRef<(THREE.PointLight | null)[]>([])
  const lampZ = useRef<Float32Array>(new Float32Array(LAMP_COUNT * 2))
  const slotOf = useRef<Int16Array>(new Int16Array(LAMP_COUNT * 2).fill(-1))
  const slotLamp = useRef<Int16Array>(new Int16Array(4).fill(-1))
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useEffect(() => {
    for (let i = 0; i < LAMP_COUNT * 2; i++) {
      const side = i < LAMP_COUNT ? -1 : 1
      const k = i % LAMP_COUNT
      lampZ.current[i] = 12 - k * LAMP_SPACING - (side > 0 ? LAMP_SPACING / 2 : 0)
    }
  }, [])

  useFrame((_, delta) => {
    const dz = ms(rt.current.speed) * delta
    const dark = darkness(rt.current.world)
    if (headMat.current) headMat.current.emissiveIntensity = 0.2 + 6 * dark
    const z = lampZ.current
    const p = poles.current
    const h = heads.current
    const a = arms.current
    if (!p || !h || !a) return
    for (let i = 0; i < z.length; i++) {
      z[i] += dz
      if (z[i] > 14) z[i] -= LOOP
      const side = i < LAMP_COUNT ? -1 : 1
      const x = side * LAMP_X
      dummy.position.set(x, LAMP_H / 2, z[i])
      dummy.updateMatrix()
      p.setMatrixAt(i, dummy.matrix)
      dummy.position.set(x - side * 0.9, LAMP_H - 0.05, z[i])
      dummy.updateMatrix()
      a.setMatrixAt(i, dummy.matrix)
      dummy.position.set(x - side * 1.7, LAMP_H - 0.12, z[i])
      dummy.updateMatrix()
      h.setMatrixAt(i, dummy.matrix)
    }
    p.instanceMatrix.needsUpdate = true
    h.instanceMatrix.needsUpdate = true
    a.instanceMatrix.needsUpdate = true

    const slots = slotLamp.current
    const so = slotOf.current
    for (let s = 0; s < slots.length; s++) {
      const li = slots[s]
      if (li >= 0 && (z[li] < -80 || z[li] > 14)) {
        so[li] = -1
        slots[s] = -1
      }
    }
    for (let i = 0; i < z.length; i++) {
      if (so[i] >= 0 || z[i] < -80 || z[i] > 14) continue
      const free = slots.indexOf(-1)
      if (free < 0) break
      slots[free] = i
      so[i] = free
    }
    for (let s = 0; s < slots.length; s++) {
      const light = lights.current[s]
      if (!light) continue
      const li = slots[s]
      if (li < 0) {
        light.intensity = 0
        continue
      }
      const side = li < LAMP_COUNT ? -1 : 1
      light.position.set(side * LAMP_X - side * 1.7, LAMP_H - 0.3, z[li])
      light.intensity = 150 * dark
    }
  })

  return (
    <group>
      <instancedMesh ref={poles} args={[undefined, undefined, LAMP_COUNT * 2]}>
        <cylinderGeometry args={[0.07, 0.11, LAMP_H, 10]} />
        <meshStandardMaterial color="#5a5f68" roughness={0.5} metalness={0.7} />
      </instancedMesh>
      <instancedMesh ref={arms} args={[undefined, undefined, LAMP_COUNT * 2]}>
        <boxGeometry args={[1.8, 0.08, 0.08]} />
        <meshStandardMaterial color="#5a5f68" roughness={0.5} metalness={0.7} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, LAMP_COUNT * 2]}>
        <boxGeometry args={[0.55, 0.12, 0.28]} />
        <meshStandardMaterial ref={headMat} color="#fff2cf" emissive="#ffd59a" emissiveIntensity={0.2} toneMapped={false} />
      </instancedMesh>
      {[0, 1, 2, 3].map((i) => (
        <pointLight
          key={i}
          ref={(l) => {
            lights.current[i] = l
          }}
          color="#ffd6a0"
          intensity={0}
          distance={70}
          decay={2}
        />
      ))}
    </group>
  )
}

function Headlights() {
  const rt = useRuntime()
  const left = useRef<THREE.SpotLight>(null)
  const right = useRef<THREE.SpotLight>(null)
  const target = useMemo(() => {
    const t = new THREE.Object3D()
    t.position.set(0, 0, -30)
    return t
  }, [])
  useFrame(() => {
    const i = 900 * rt.current.power * darkness(rt.current.world)
    if (left.current) left.current.intensity = i
    if (right.current) right.current.intensity = i
  })
  return (
    <group>
      <primitive object={target} />
      <spotLight ref={left} position={[-0.7, 0.7, -2.1]} target={target} angle={0.55} penumbra={0.7} distance={90} decay={2} color="#f6f2e4" intensity={0} />
      <spotLight ref={right} position={[0.7, 0.7, -2.1]} target={target} angle={0.55} penumbra={0.7} distance={90} decay={2} color="#f6f2e4" intensity={0} />
    </group>
  )
}
