import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useRuntime } from '../runtime'
import { sohColor } from '../../lib/health'
import { worldFromSoh } from '../world'

const PARKED_POS = new THREE.Vector3(-0.32, 1.32, 0.5)
const PARKED_LOOK = new THREE.Vector3(-0.3, 0.92, -3)
const DRIVE_POS = new THREE.Vector3(-0.35, 1.21, 0.36)
const DRIVE_LOOK = new THREE.Vector3(0.1, 0.88, -8)

/** ?debugcam=x,y,z,lx,ly,lz : caméra libre pour vérifier la géométrie de l'habitacle. */
const DEBUG = (() => {
  const q = new URLSearchParams(window.location.search).get('debugcam')
  if (!q) return null
  const v = q.split(',').map(Number)
  return v.length === 6 && v.every((n) => Number.isFinite(n)) ? v : [1.4, 1.5, 1.6, -0.3, 0.9, -0.8]
})()

/**
 * Pilote la caméra (position conducteur, regard à la souris, micro-mouvements)
 * et fait évoluer le runtime : allumage progressif, vitesse, couleur LED.
 */
export function Driver() {
  const rt = useRuntime()
  const camera = useThree((s) => s.camera)
  const pos = useRef(PARKED_POS.clone())
  const look = useRef(PARKED_LOOK.clone())
  const tmp = useRef(new THREE.Vector3())
  const ledTarget = useRef(new THREE.Color('#38bdf8'))
  const led = useRef(new THREE.Color('#000000'))
  const pointer = useRef({ x: 0, y: 0 })

  useFrame((state, delta) => {
    const r = rt.current
    const t = state.clock.elapsedTime
    const d = Math.min(delta, 0.05)

    // Allumage : flicker puis montée franche.
    if (r.phase === 'starting') {
      if (r.startedAt < 0) r.startedAt = t
      const e = t - r.startedAt
      const ramp = THREE.MathUtils.clamp((e - 0.3) / 1.4, 0, 1)
      const flicker = e < 0.9 ? (Math.sin(e * 55) > 0.2 ? 1 : 0.35) : 1
      r.power = ramp * flicker
      if (e > 2.0) r.phase = 'driving'
    }
    if (r.phase === 'driving') {
      r.power = THREE.MathUtils.damp(r.power, 1, 4, d)
      r.speed = THREE.MathUtils.damp(r.speed, 82 + Math.sin(t * 0.13) * 6, 0.35, d)
    } else if (r.phase === 'parked') {
      r.power = 0
      r.speed = 0
    }

    // Paysage : cible dérivée du SOH, rejointe en douceur (≈ 3 s pour un changement complet).
    const soh = r.prediction?.soh_pct ?? undefined
    if (soh !== undefined) {
      const target = worldFromSoh(soh)
      const step = target - r.world
      // Amortissement exponentiel plafonné en vitesse : pas de saut, même sur un grand écart.
      const damped = step * (1 - Math.exp(-1.1 * d))
      const maxStep = 0.45 * d
      r.world += Math.max(-maxStep, Math.min(maxStep, damped))
    }

    // LED d'ambiance : suit la santé prédite (bleu tant que rien n'est prédit).
    ledTarget.current.set(soh === undefined ? '#38bdf8' : sohColor(soh))
    led.current.lerp(ledTarget.current, 1 - Math.exp(-3 * d))
    r.ledColor = `#${led.current.getHexString()}`

    // Caméra.
    if (DEBUG) {
      camera.position.set(DEBUG[0], DEBUG[1], DEBUG[2])
      camera.lookAt(DEBUG[3], DEBUG[4], DEBUG[5])
      return
    }
    const driving = r.phase !== 'parked'
    const targetPos = driving ? DRIVE_POS : PARKED_POS
    const targetLook = driving ? DRIVE_LOOK : PARKED_LOOK
    const moving = r.speed / 90
    const bobY = Math.sin(t * 1.7) * 0.004 * moving + Math.sin(t * 7.3) * 0.0012 * moving
    const bobX = Math.sin(t * 0.9) * 0.003 * moving
    tmp.current.copy(targetPos).add(new THREE.Vector3(bobX, bobY, 0))
    pos.current.lerp(tmp.current, 1 - Math.exp(-2.2 * d))

    // Regard à la souris : petit débattement, comme si on tournait la tête.
    // Figé quand la souris est sur l'écran central, pour que l'écran ne bouge pas sous le doigt.
    if (!r.lookLocked) {
      pointer.current.x = state.pointer.x
      pointer.current.y = state.pointer.y
    }
    // Vers le bas, le débattement est plus grand : on peut baisser les yeux sur la console et le levier.
    const lookY = pointer.current.y >= 0 ? pointer.current.y * 0.35 : pointer.current.y * 2.4
    tmp.current.copy(targetLook).add(new THREE.Vector3(pointer.current.x * 0.8, lookY, 0))
    look.current.lerp(tmp.current, 1 - Math.exp(-3 * d))

    camera.position.copy(pos.current)
    camera.lookAt(look.current)
  })
  return null
}
