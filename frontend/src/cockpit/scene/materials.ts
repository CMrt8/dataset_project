import * as THREE from 'three'
import { makeBrushedMetal, makeFabricBump, makeStitch } from '../textures/painters'

/**
 * Textures photo de l'habitacle (Poly Haven, CC0), 512 px :
 *   fabric_leather_02      — Rob Tuytel,          https://polyhaven.com/a/fabric_leather_02
 *   black_walnut_veneer_01 — Jenelle van Heerden, https://polyhaven.com/a/black_walnut_veneer_01
 * Chargées sans suspendre le rendu : les matériaux existent tout de suite, les images arrivent ensuite.
 */
function pbrSet(name: string, repeat: number) {
  const loader = new THREE.TextureLoader()
  const load = (kind: string, srgb = false) => {
    const t = loader.load(`/cockpit/textures/${name}_${kind}.jpg`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat, repeat)
    t.anisotropy = 4
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: load('diff', true), normalMap: load('nor'), roughnessMap: load('rough') }
}

type CabinMaterials = ReturnType<typeof createCabinMaterials>
let shared: CabinMaterials | null = null

/** Jeu de matériaux PBR de l'habitacle, créé une fois et partagé par tous les composants. */
export function useCabinMaterials(): CabinMaterials {
  if (!shared) shared = createCabinMaterials()
  return shared
}

function createCabinMaterials() {
  // Cuir grainé : la photo est fauve, on la teinte selon la pièce.
  const leatherFine = pbrSet('fabric_leather_02', 6)
  const leatherSeat = pbrSet('fabric_leather_02', 3)
  const walnutMaps = pbrSet('black_walnut_veneer_01', 1)
  const brushed = makeBrushedMetal()

  const softTouch = new THREE.MeshPhysicalMaterial({
    ...leatherFine,
    color: '#3d3a36', // planche gainée de cuir sombre
    roughness: 1,
    normalScale: new THREE.Vector2(0.9, 0.9),
    sheen: 0.2,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color('#2a2622'),
    envMapIntensity: 0.55,
  })
  const lowerDash = new THREE.MeshPhysicalMaterial({
    color: '#15171d',
    roughness: 0.8,
    metalness: 0.02,
    normalMap: leatherFine.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    envMapIntensity: 0.4,
  })
  const pianoBlack = new THREE.MeshPhysicalMaterial({
    color: '#0a0a0d',
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  })
  // Cadre des écrans : noir satiné. Un laqué brillant y accrochait le soleil ; le reflet,
  // grossi par le bloom, se déplaçait avec le soleil à chaque mise à jour des données.
  const bezel = new THREE.MeshStandardMaterial({
    color: '#0b0c0f',
    roughness: 0.55,
    metalness: 0.05,
    envMapIntensity: 0.5,
  })
  // Aluminium brossé : stries procédurales dans la rugosité. Reflets modérés : sous le ciel de jour,
  // un alu poli saturait et le bloom le faisait briller comme une lampe.
  const aluminium = new THREE.MeshStandardMaterial({
    color: '#a4a9b1',
    metalness: 1,
    roughness: 0.5,
    roughnessMap: brushed,
    envMapIntensity: 0.55,
  })
  // Cuir des sièges, accoudoirs et soufflet : cognac.
  const leather = new THREE.MeshPhysicalMaterial({
    ...leatherSeat,
    color: '#b59a86',
    roughness: 1,
    normalScale: new THREE.Vector2(0.8, 0.8),
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#5a3a22'),
    envMapIntensity: 0.6,
  })
  // Volant : même cuir, teinté presque noir.
  const wheelLeather = new THREE.MeshPhysicalMaterial({
    ...leatherFine,
    color: '#2b2826',
    roughness: 1,
    normalScale: new THREE.Vector2(0.7, 0.7),
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#2a2622'),
    envMapIntensity: 0.6,
  })
  // Placage de noyer verni (boîte à gants, console).
  const walnut = new THREE.MeshPhysicalMaterial({
    ...walnutMaps,
    color: '#5b3f2c',
    roughness: 1,
    normalScale: new THREE.Vector2(0.4, 0.4),
    // Vernis léger : un vernis plein reflétait le ciel de jour et délavait le veinage.
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.5,
  })
  const headliner = new THREE.MeshStandardMaterial({ color: '#24262c', roughness: 1, metalness: 0 })
  // Textile gris du pavillon, des montants et des hauts de porte : comme dans une vraie voiture, ces
  // pièces sont habillées de tissu clair, ce qui donne du volume à la cabine (elles étaient noires).
  const weave = makeFabricBump()
  weave.repeat.set(48, 48)
  const fabric = new THREE.MeshStandardMaterial({
    color: '#3f4146',
    roughness: 1,
    metalness: 0,
    bumpMap: weave,
    bumpScale: 0.6,
    envMapIntensity: 0.5,
  })
  // Surpiqûres de la planche de bord et de la casquette.
  const stitchMap = makeStitch()
  const stitch = new THREE.MeshStandardMaterial({
    map: stitchMap,
    transparent: true,
    alphaTest: 0.4,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
  // Vitres sans vernis et un peu moins lisses : le reflet du soleil sur le pare-brise, très
  // surexposé, faisait une tache jaune au bloom qui suivait le soleil (donc le SOH).
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#6f93b8',
    transparent: true,
    opacity: 0.07,
    roughness: 0.3,
    metalness: 0,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
    forceSinglePass: true, // transparent + double face : sinon chaque vitre est dessinée deux fois
    depthWrite: false,
  })
  // Capot : vernis satiné. Le vernis brillant renvoyait le soleil en une tache surexposée
  // (jaune, franges roses et cyan au bloom) qui suivait le soleil, donc le SOH.
  const paint = new THREE.MeshPhysicalMaterial({
    color: '#1b2533',
    metalness: 0.5,
    roughness: 0.62,
    clearcoat: 0.25,
    clearcoatRoughness: 0.6,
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
  return { fabric, stitch, softTouch, lowerDash, pianoBlack, bezel, aluminium, leather, wheelLeather, walnut, headliner, glass, mirror, screenGlass, paint }
}
