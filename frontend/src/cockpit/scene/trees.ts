import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Essences d'arbres du bord de route. Trois sont générées par le code (chêne, épicéa, peuplier) ;
 * la quatrième est un arbre scanné, réduit à deux images croisées (voir makeScanned).
 * Chaque essence fournit un bois (tronc + branches) et un feuillage ; le feuillage enveloppe toujours
 * le haut du bois, ce qui garantit qu'il n'y a jamais de vide entre les deux.
 * Le feuillage est centré sur son milieu (`cy`) pour pouvoir se clairsemer sur place au crépuscule.
 */
export interface Species {
  id: 'chene' | 'sapin' | 'peuplier' | 'scan'
  label: string
  wood: THREE.BufferGeometry
  foliage: THREE.BufferGeometry
  /** Hauteur du centre du feuillage, en mètres (arbre à l'échelle 1). */
  cy: number
  /** Arbre « carte » : image d'un arbre scanné, à plaquer sur `wood` (bois nu) et `foliage` (arbre feuillu). */
  card?: string
}

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 48271) % 2147483647
    return s / 2147483647
  }
}

const UP = new THREE.Vector3(0, 1, 0)

/** Tronçon de bois effilé entre deux points. */
function limb(a: [number, number, number], b: [number, number, number], r0: number, r1: number, sides = 6) {
  const from = new THREE.Vector3(...a)
  const to = new THREE.Vector3(...b)
  const dir = to.clone().sub(from)
  const len = dir.length()
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1)
  g.translate(0, len / 2, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()))
  g.translate(from.x, from.y, from.z)
  g.deleteAttribute('uv')
  return g
}

/** Masse de feuilles : boule bosselée sur plusieurs fréquences, pour casser la silhouette ronde. */
function clump(c: [number, number, number], rad: number, squash: number, seed: number, tint = 1) {
  const g = new THREE.IcosahedronGeometry(rad, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const o = seed * 1.7
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // Déplacement déterministe par position : les sommets confondus restent confondus.
    const n =
      0.2 * Math.sin(v.x * 2.9 + o) * Math.cos(v.z * 2.3 - o) +
      0.13 * Math.sin(v.y * 4.1 + v.x * 1.3 + o * 2) +
      0.08 * Math.cos(v.z * 5.3 + v.y * 2.1 - o)
    v.multiplyScalar(1 + n)
    p.setXYZ(i, v.x + c[0], v.y * squash + c[1], v.z + c[2])
  }
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  const m = mergeVertices(g)
  m.userData.tint = tint
  return m
}

/** Étage de conifère : cône au bord dentelé et tombant. */
function tier(y: number, rad: number, h: number, seed: number) {
  const g = new THREE.ConeGeometry(rad, h, 10, 1)
  g.translate(0, h / 2, 0)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const py = p.getY(i)
    if (py > 0.01) continue // seule la couronne basse est travaillée
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const k = 1 + 0.22 * Math.sin(a * 5 + seed) + 0.1 * Math.cos(a * 3 - seed * 2)
    p.setXYZ(i, p.getX(i) * k, py - 0.18 * rad * (k - 0.8), p.getZ(i) * k)
  }
  g.rotateY(seed)
  g.translate(0, y, 0)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  return mergeVertices(g)
}

/**
 * Fusionne les masses de feuillage, recentre, et peint un dégradé : dessous et cœur ombrés,
 * dessus éclairé, légère variation d'une masse à l'autre.
 */
function finishFoliage(parts: THREE.BufferGeometry[], hue: [number, number, number], seed: number) {
  const r = rng(seed)
  for (const g of parts) {
    const n = (g.attributes.position as THREE.BufferAttribute).count
    const shade = (g.userData.tint ?? 1) * (0.9 + r() * 0.2)
    const col = new Float32Array(n * 3).fill(shade)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  const merged = mergeGeometries(parts)!
  merged.computeVertexNormals()
  merged.computeBoundingBox()
  const box = merged.boundingBox!
  const cy = (box.min.y + box.max.y) / 2
  const pos = merged.attributes.position as THREE.BufferAttribute
  const nor = merged.attributes.normal as THREE.BufferAttribute
  const col = merged.attributes.color as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - box.min.y) / (box.max.y - box.min.y)
    // Hauteur dans l'arbre + orientation de la facette : le dessous des masses reste sombre.
    const k = col.getX(i) * (0.5 + 0.32 * t + 0.18 * (nor.getY(i) * 0.5 + 0.5))
    col.setXYZ(i, k * hue[0], k * hue[1], k * hue[2])
  }
  merged.translate(0, -cy, 0)
  return { foliage: merged, cy }
}

function finishWood(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts)!
  merged.computeVertexNormals()
  return merged
}

/** Feuillu à branches (chêne) : quatre charpentières, une masse de feuilles au bout de chacune. */
function makeOak(): Species {
  const wood = finishWood([
    limb([0, 0, 0], [0.06, 1.5, 0.03], 0.3, 0.2, 8),
    limb([0.06, 1.5, 0.03], [0, 3.1, 0], 0.2, 0.12, 7),
    limb([0.04, 1.7, 0], [1.35, 3.2, 0.4], 0.12, 0.05),
    limb([0.03, 2.0, 0], [-1.3, 3.4, -0.35], 0.11, 0.05),
    limb([0, 2.3, 0], [0.25, 3.7, -1.2], 0.1, 0.04),
    limb([0, 2.5, 0], [-0.35, 3.9, 1.05], 0.1, 0.04),
  ])
  const { foliage, cy } = finishFoliage(
    [
      clump([0, 4.25, 0], 1.75, 0.9, 1),
      clump([1.45, 3.45, 0.45], 1.25, 0.85, 2, 0.94),
      clump([-1.4, 3.65, -0.4], 1.3, 0.85, 3, 0.97),
      clump([0.3, 3.9, -1.3], 1.15, 0.85, 4, 0.92),
      clump([-0.4, 4.1, 1.15], 1.2, 0.85, 5),
      clump([0.7, 5.0, 0.3], 1.05, 0.8, 6, 1.06),
      clump([-0.6, 5.1, -0.3], 1.0, 0.8, 7, 1.08),
    ],
    [1, 1, 1],
    11,
  )
  return { id: 'chene', label: 'Chêne', wood, foliage, cy }
}

/** Conifère (épicéa) : tronc droit, six étages de branches tombantes qui se recouvrent. */
function makeSpruce(): Species {
  const wood = finishWood([limb([0, 0, 0], [0, 6.6, 0], 0.2, 0.03, 7)])
  const tiers: THREE.BufferGeometry[] = []
  const N = 6
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    tiers.push(tier(1.1 + t * 4.6, 1.95 - t * 1.35, 2.0 - t * 0.5, i * 1.9 + 0.4))
  }
  // Teinte plus froide et plus sombre que le feuillu.
  const { foliage, cy } = finishFoliage(tiers, [0.62, 0.8, 0.72], 12)
  return { id: 'sapin', label: 'Épicéa', wood, foliage, cy }
}

/** Peuplier d'Italie : colonne étroite et haute, typique des bords de route. */
function makePoplar(): Species {
  const wood = finishWood([limb([0, 0, 0], [0, 2.4, 0], 0.22, 0.14, 7), limb([0, 2.4, 0], [0, 8.6, 0], 0.14, 0.03, 6)])
  const { foliage, cy } = finishFoliage(
    [
      clump([0, 2.9, 0], 0.95, 1.7, 1, 0.92),
      clump([0.12, 4.6, 0.05], 1.1, 1.8, 2, 0.97),
      clump([-0.1, 6.4, -0.05], 1.0, 1.8, 3),
      clump([0, 8.0, 0], 0.75, 1.9, 4, 1.06),
    ],
    [0.95, 1.05, 0.8],
    13,
  )
  return { id: 'peuplier', label: 'Peuplier', wood, foliage, cy }
}

/**
 * Arbre scanné « Island Tree 02 » (Rob Tuytel et Rico Cilliers, Poly Haven, CC0).
 * Le modèle d'origine fait un million de triangles : il est rendu une fois, de face et de profil,
 * dans une image 2 × 2 (en haut l'arbre feuillu, en bas le bois nu). Ici, deux plans croisés au pied
 * du tronc portent ces images : 8 triangles par arbre, et l'aspect d'un vrai arbre vu depuis la route.
 */
const SCAN = { url: '/cockpit/trees/island_tree_02.webp', frame: 4.292, cx: 0.055, cz: 0.925, scale: 2.1, cy: 2.45 }

function cardGeometry(row: 0 | 1, offsetY: number): THREE.BufferGeometry {
  const { frame, cx, cz, scale } = SCAN
  const h = frame / 2
  // Le bas de l'image porte la motte de terre du scan : on la coupe et on pose la coupe au sol.
  const cut = 0.03
  const y0 = 0
  const y1 = frame * (1 - cut)
  const v1 = row === 0 ? 1 : 0.5
  const v0 = v1 - 0.5 * (1 - cut)
  const e = 0.002 // marge anti-bavure entre les quatre vignettes
  const pos: number[] = []
  const uv: number[] = []
  const facing: number[] = []
  const idx: number[] = []
  const quad = (a: [number, number, number], b: [number, number, number], u0: number, u1: number) => {
    const n = pos.length / 3
    // Direction dans laquelle le plan regarde : sert à l'effacer quand on le voit par la tranche.
    const f = new THREE.Vector3(b[2] - a[2], 0, a[0] - b[0]).normalize()
    for (let k = 0; k < 4; k++) facing.push(f.x, 0, f.z)
    pos.push(a[0], y0, a[2], b[0], y0, b[2], b[0], y1, b[2], a[0], y1, a[2])
    uv.push(u0 + e, v0 + e, u1 - e, v0 + e, u1 - e, v1 - e, u0 + e, v1 - e)
    // Deux faces par plan (même image vue des deux côtés), sans matériau double face.
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2)
  }
  // Vue de face : la droite de l'image est +x. Vue de profil : la droite de l'image est −z.
  quad([cx - h, 0, 0], [cx + h, 0, 0], 0, 0.5)
  quad([0, 0, cz + h], [0, 0, cz - h], 0.5, 1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  // Normales vers le haut : l'image reçoit la lumière du ciel et du soleil de façon uniforme.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3))
  g.setAttribute('facing', new THREE.Float32BufferAttribute(facing, 3))
  g.setIndex(idx)
  g.scale(scale, scale, scale)
  g.translate(0, -offsetY, 0)
  return g
}

function makeScanned(): Species {
  const cy = SCAN.cy * SCAN.scale
  return { id: 'scan', label: 'Arbre scanné', wood: cardGeometry(1, 0), foliage: cardGeometry(0, cy), cy, card: SCAN.url }
}

export function makeSpecies(): Species[] {
  return [makeOak(), makeSpruce(), makePoplar(), makeScanned()]
}

/**
 * Essences plantées : le mélange des quatre (choix du 3/12).
 * `?arbres=chene|sapin|peuplier|scan` n'en plante qu'une, pour comparer.
 */
export function plantedSpecies(all: Species[]): Species[] {
  const q = new URLSearchParams(window.location.search).get('arbres')
  const one = all.find((s) => s.id === q)
  return one ? [one] : all
}
