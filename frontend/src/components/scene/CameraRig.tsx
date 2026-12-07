import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

const START = new THREE.Vector3(-4, 26, 42)
const END = new THREE.Vector3(11, 8.5, 16.5)
const TARGET = new THREE.Vector3(0, 0.6, 0)
const FLIGHT_SECONDS = 2.8

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/** Vol de caméra à l'arrivée, puis contrôles orbitaux avec rotation lente. */
export function CameraRig({ onArrived }: { onArrived?: () => void }) {
  const camera = useThree((s) => s.camera)
  const [flying, setFlying] = useState(true)
  const start = useRef<number | null>(null)
  const arrived = useRef(false)

  useEffect(() => {
    camera.position.copy(START)
    camera.lookAt(TARGET)
  }, [camera])

  useFrame((state) => {
    if (!flying) return
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = Math.min(1, (state.clock.elapsedTime - start.current) / FLIGHT_SECONDS)
    const k = easeOutCubic(t)
    camera.position.lerpVectors(START, END, k)
    camera.lookAt(TARGET)
    if (t >= 1 && !arrived.current) {
      arrived.current = true
      setFlying(false)
      onArrived?.()
    }
  })

  if (flying) return null
  return (
    <OrbitControls
      makeDefault
      target={TARGET}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      autoRotate
      autoRotateSpeed={0.5}
      minDistance={10}
      maxDistance={34}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.15}
    />
  )
}
