/**
 * Voiture réaliste de la vue voiture.
 *
 * Modèle : « CarConcept », Khronos glTF Sample Assets
 *   https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
 *   Licence CC BY 4.0 — © 2024 Darmstadt Graphics Group GmbH, modèle et textures Eric Chadwick,
 *   d'après un modèle CC0 de « Unity Fan ».
 * Aucune marque de constructeur automobile. Les logos Khronos (marque déposée, hors licence CC BY)
 * ont été retirés du fichier : plaque d'immatriculation, flancs des pneus, emblème du volant.
 *
 * Fichier public/garage/car-concept.glb, préparé avec gltf-transform 4 (3/12/2026) : intérieur caché,
 * essuie-glaces, pédales et étriers retirés, maillages fusionnés par matériau (≈ 20 draw calls par voiture
 * au lieu de 71), géométrie simplifiée (≈ 25 k triangles au lieu de 213 k), textures 1024 px en WebP,
 * compression meshopt. 11,8 Mo → 684 ko.
 *
 * Un seul chargement pour toute la flotte : chaque voiture clone la scène et ses deux matériaux de peinture.
 */
import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { BodyType } from './fleet'

export const CAR_URL = '/garage/car-concept.glb'

/** Dimensions du modèle d'origine (mètres) : il pointe vers +z, centre en z = 0,24. */
const MODEL = { length: 4.36, height: 1.15, zCenter: 0.24 }

/**
 * Une seule silhouette pour toute la flotte : on l'adapte au gabarit par une mise à l'échelle légère
 * (citadine plus courte, SUV et utilitaire plus hauts).
 */
export const BODY_SCALE: Record<BodyType, [number, number, number]> = {
  citadine: [0.9, 0.98, 0.84],
  berline: [1, 1, 1.05],
  suv: [1.04, 1.16, 1.08],
  utilitaire: [1.06, 1.3, 1.16],
}

export function carHeight(body: BodyType): number {
  return MODEL.height * BODY_SCALE[body][1]
}

export function carLength(body: BodyType): number {
  return MODEL.length * BODY_SCALE[body][2]
}

const PAINT_MATERIALS = new Set(['Paint 1 Carmine', 'Paint 2 Carmine'])

/**
 * Vitrage partagé par toute la flotte. Le verre d'origine utilise la transmission, qui oblige three.js
 * à rendre la scène une deuxième fois : trop cher sur mobile. Un verre teinté semi-transparent suffit vu de haut.
 */
const GLASS = new THREE.MeshPhysicalMaterial({
  name: 'Glass (teinté)',
  color: '#0b1119',
  roughness: 0.06,
  metalness: 0,
  transparent: true,
  opacity: 0.62,
  envMapIntensity: 1.6,
})

/** Plaque générique avec l'identifiant de la voiture, à la place du logo du modèle d'origine. */
function makePlate(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f2f4f7'
  g.fillRect(0, 0, 512, 128)
  g.fillStyle = '#1f4fa8'
  g.fillRect(0, 0, 46, 128)
  g.fillRect(466, 0, 46, 128)
  g.strokeStyle = '#111'
  g.lineWidth = 6
  g.strokeRect(3, 3, 506, 122)
  g.fillStyle = '#111'
  g.font = '700 76px "JetBrains Mono", ui-monospace, monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 256, 68)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.flipY = false // convention des UV glTF
  return t
}

export function CarModel({ body, paint, plate }: { body: BodyType; paint: string; plate: string }) {
  const { scene } = useGLTF(CAR_URL, false, true)

  const { object, owned } = useMemo(() => {
    const object = scene.clone(true)
    const owned: { dispose: () => void }[] = []
    const paints = new Map<THREE.Material, THREE.Material>()
    object.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshPhysicalMaterial
      if (PAINT_MATERIALS.has(mat.name)) {
        let m = paints.get(mat) as THREE.MeshPhysicalMaterial | undefined
        if (!m) {
          m = mat.clone()
          // Peinture d'origine 100 % métallique : sa couleur ne vient que des reflets. Vernis métallisé plus lisible.
          m.color.set(paint)
          m.metalness = 0.45
          m.roughness = 0.34
          m.clearcoat = 1
          m.clearcoatRoughness = 0.05
          paints.set(mat, m)
          owned.push(m)
        }
        mesh.material = m
      } else if (mat.name === 'Glass') {
        mesh.material = GLASS
      } else if (mat.name === 'License') {
        const m = mat.clone()
        m.map = makePlate(plate)
        m.color.set('#ffffff')
        owned.push(m, m.map)
        mesh.material = m
      }
    })
    return { object, owned }
  }, [scene, paint, plate])

  useEffect(() => () => owned.forEach((o) => o.dispose()), [owned])

  const [sx, sy, sz] = BODY_SCALE[body]
  return <primitive object={object} scale={[sx, sy, sz]} position={[0, 0, -MODEL.zCenter * sz]} />
}

useGLTF.preload(CAR_URL, false, true)
