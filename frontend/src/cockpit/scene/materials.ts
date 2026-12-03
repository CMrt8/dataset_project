import { useMemo } from 'react'
import * as THREE from 'three'
import { makeLeatherBump } from '../textures/painters'

/** Jeu de matériaux PBR de l'habitacle, partagés entre les meshes. */
export function useCabinMaterials() {
  return useMemo(() => {
    const leatherBump = makeLeatherBump()
    const softTouch = new THREE.MeshPhysicalMaterial({
      color: '#202329',
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: leatherBump,
      bumpScale: 0.0025,
      sheen: 0.15,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color('#1a1c22'),
      envMapIntensity: 0.6,
    })
    const lowerDash = new THREE.MeshPhysicalMaterial({
      color: '#15171d',
      roughness: 0.85,
      metalness: 0.02,
      bumpMap: leatherBump,
      bumpScale: 0.002,
      envMapIntensity: 0.4,
    })
    const pianoBlack = new THREE.MeshPhysicalMaterial({
      color: '#0a0a0d',
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
    })
    const aluminium = new THREE.MeshStandardMaterial({
      color: '#b9bec8',
      roughness: 0.32,
      metalness: 1,
      envMapIntensity: 1.4,
    })
    const leather = new THREE.MeshPhysicalMaterial({
      color: '#1a1a1e',
      roughness: 0.58,
      metalness: 0,
      bumpMap: leatherBump,
      bumpScale: 0.004,
      sheen: 0.3,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#26262c'),
      envMapIntensity: 0.7,
    })
    const headliner = new THREE.MeshStandardMaterial({ color: '#24262c', roughness: 1, metalness: 0 })
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#6f93b8',
      transparent: true,
      opacity: 0.07,
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const paint = new THREE.MeshPhysicalMaterial({
      color: '#1b2533',
      metalness: 0.6,
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.8,
    })
    const mirror = new THREE.MeshStandardMaterial({ color: '#8a94a6', roughness: 0.02, metalness: 1, envMapIntensity: 2.5 })
    const screenGlass = new THREE.MeshPhysicalMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.12,
      roughness: 0.08,
      clearcoat: 1,
      envMapIntensity: 0.6,
      depthWrite: false,
    })
    return { softTouch, lowerDash, pianoBlack, aluminium, leather, headliner, glass, mirror, screenGlass, paint }
  }, [])
}
