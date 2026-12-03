/**
 * Véhicules de la vue voiture.
 *
 * Modèles : « Car Kit » 3.1 de Kenney (www.kenney.nl/assets/car-kit), licence CC0, sans marque de constructeur.
 * Six fichiers copiés tels quels dans public/garage/kenney/ (environ 2 000 triangles chacun), avec leur
 * palette partagée Textures/colormap.png.
 *
 * Le kit est stylisé : chaque triangle prend sa couleur dans une case de la palette (8 colonnes × 4 lignes).
 * On s'en sert pour séparer la carrosserie, le bas de caisse, le vitrage et les feux du reste (pneus, jantes),
 * puis on leur donne les matériaux du site : peinture vernie à la couleur du véhicule, verre sombre, feux lumineux.
 */
import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { ModelKey } from './fleet'

/** Mise à l'échelle commune : le kit est dessiné « jouet », 1,5 m de large. */
const SCALE = 1.36

interface ModelSpec {
  url: string
  /** Dimensions du fichier d'origine (mètres), avant mise à l'échelle. */
  length: number
  height: number
}

const MODELS: Record<ModelKey, ModelSpec> = {
  berline: { url: '/garage/kenney/sedan.glb', length: 2.55, height: 1.3 },
  compacte: { url: '/garage/kenney/hatchback-sports.glb', length: 2.85, height: 1.1 },
  taxi: { url: '/garage/kenney/taxi.glb', length: 2.75, height: 1.5 },
  suv: { url: '/garage/kenney/suv.glb', length: 2.55, height: 1.3 },
  fourgon: { url: '/garage/kenney/van.glb', length: 2.75, height: 1.35 },
  camion: { url: '/garage/kenney/delivery.glb', length: 3.25, height: 1.65 },
}

export const CAR_WIDTH = 1.5 * SCALE

export function carHeight(model: ModelKey): number {
  return MODELS[model].height * SCALE
}

export function carLength(model: ModelKey): number {
  return MODELS[model].length * SCALE
}

/** Verre teinté opaque, partagé par toute la flotte : les modèles n'ont pas d'habitacle. */
const GLASS = new THREE.MeshPhysicalMaterial({
  name: 'Vitrage',
  color: '#0b1119',
  roughness: 0.06,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.8,
  side: THREE.DoubleSide,
})

/** Phares : blanc chaud lumineux, à la place des blocs jaunes du kit. */
const HEADLIGHT = new THREE.MeshStandardMaterial({ name: 'Phares', color: '#fff4dc', emissive: '#fff1d0', emissiveIntensity: 1.6, roughness: 0.3 })
const TAILLIGHT = new THREE.MeshStandardMaterial({ name: 'Feux arrière', color: '#7a0d12', emissive: '#ff2a2a', emissiveIntensity: 1.4, roughness: 0.3 })

const LOWER_TINT = new THREE.Color('#15181e')

const PAINT = 0
const GLAZING = 1
const OTHER = 2
const LOWER = 3
const FRONT_LIGHT = 4
const REAR_LIGHT = 5
const ROLES = 6

/** Rôle d'un triangle d'après la case de palette où tombe le centre de ses UV. */
function roleOf(u: number, v: number): number {
  const col = Math.min(7, Math.floor(u * 8))
  const row = Math.min(3, Math.floor(v * 4))
  if (row === 1) return PAINT
  if (row === 2 && col === 3) return LOWER
  if (row === 3) {
    if (col === 0) return GLAZING
    if (col === 1) return FRONT_LIGHT
    if (col === 2) return REAR_LIGHT
  }
  return OTHER
}

/**
 * Réordonne les triangles d'une géométrie en groupes, un par rôle,
 * pour pouvoir donner un matériau à chacun. Fait une fois par fichier, partagé entre les véhicules.
 */
function splitByRole(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone()
  geometry.deleteAttribute('tangent')
  const uv = geometry.getAttribute('uv')
  const count = uv.count / 3
  const buckets: number[][] = Array.from({ length: ROLES }, () => [])
  for (let t = 0; t < count; t++) {
    const i = t * 3
    const u = (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3
    const v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3
    buckets[roleOf(u, v)].push(i, i + 1, i + 2)
  }
  geometry.setIndex(buckets.flat())
  let start = 0
  for (let role = 0; role < ROLES; role++) {
    // Pas de groupe vide : il coûterait un appel de dessin pour rien.
    if (buckets[role].length > 0) geometry.addGroup(start, buckets[role].length, role)
    start += buckets[role].length
  }
  return geometry
}

const splitCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>()

export function CarModel({ model, paint }: { model: ModelKey; paint: string }) {
  const { scene } = useGLTF(MODELS[model].url)

  const { object, owned } = useMemo(() => {
    const object = scene.clone(true)
    const paintMaterial = new THREE.MeshPhysicalMaterial({
      name: 'Peinture',
      color: paint,
      metalness: 0.45,
      roughness: 0.34,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
    })
    // Bas de caisse et pare-chocs : la même teinte, assombrie, à la place du gris uniforme du kit.
    const lowerMaterial = paintMaterial.clone()
    lowerMaterial.name = 'Bas de caisse'
    lowerMaterial.color.lerp(LOWER_TINT, 0.5)
    lowerMaterial.roughness = 0.5
    lowerMaterial.clearcoat = 0.4
    object.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      let split = splitCache.get(mesh.geometry)
      if (!split) {
        split = splitByRole(mesh.geometry)
        splitCache.set(mesh.geometry, split)
      }
      // Le matériau d'origine (palette du kit) reste pour pneus, jantes, bas de caisse et feux.
      mesh.material = [paintMaterial, GLASS, mesh.material as THREE.Material, lowerMaterial, HEADLIGHT, TAILLIGHT]
      mesh.geometry = split
    })
    return { object, owned: [paintMaterial, lowerMaterial] }
  }, [scene, paint])

  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned])

  return <primitive object={object} scale={SCALE} />
}

for (const spec of Object.values(MODELS)) useGLTF.preload(spec.url)
