/**
 * Paysage continu piloté par la santé de la batterie.
 *
 * Un seul paramètre w ∈ [0, 1] décrit le monde :
 *   0   = vallée verte au soleil (batterie saine)
 *   0.5 = crépuscule orangé (dégradation à surveiller)
 *   1   = enfer volcanique (fin de vie)
 * Chaque élément du décor lit w et interpole ses couleurs et intensités
 * entre trois clés. w est lissé dans le temps (Driver), d'où des transitions fluides.
 */
import * as THREE from 'three'

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/**
 * SOH (%) -> w. 92 et plus : paradis ; 84 (milieu du risque modéré) : crépuscule ;
 * 77 et moins (sous le seuil de fin de vie) : enfer. Linéaire entre ces points.
 */
export function worldFromSoh(soh: number): number {
  if (soh >= 92) return 0
  if (soh >= 84) return (0.5 * (92 - soh)) / 8
  if (soh >= 77) return 0.5 + (0.5 * (84 - soh)) / 7
  return 1
}

type Tri<T> = readonly [T, T, T]

const colorCache = new Map<string, THREE.Color>()
function col(hex: string) {
  let c = colorCache.get(hex)
  if (!c) {
    c = new THREE.Color(hex)
    colorCache.set(hex, c)
  }
  return c
}

/** Interpole une couleur entre les trois clés (dans l'espace linéaire). */
export function triColor(out: THREE.Color, t: Tri<string>, w: number): THREE.Color {
  if (w <= 0.5) return out.lerpColors(col(t[0]), col(t[1]), smooth(0, 1, w * 2))
  return out.lerpColors(col(t[1]), col(t[2]), smooth(0, 1, (w - 0.5) * 2))
}

export function triNum(t: Tri<number>, w: number): number {
  if (w <= 0.5) return THREE.MathUtils.lerp(t[0], t[1], smooth(0, 1, w * 2))
  return THREE.MathUtils.lerp(t[1], t[2], smooth(0, 1, (w - 0.5) * 2))
}

export const PALETTE = {
  skyTop: ['#2a78d6', '#2b2452', '#240404'],
  skyHorizon: ['#a9d8f5', '#f0874a', '#e0401a'],
  // Brume accordée à l'horizon des photos de ciel (jour, soir), pour fondre le sol 3D dans le panorama.
  fog: ['#9fb0a6', '#9a7a62', '#6a120a'],
  fogNear: [140, 70, 30],
  fogFar: [700, 560, 460],
  sunColor: ['#fff3c8', '#ff8f40', '#ff3a10'],
  sunX: [0.35, 0.2, 0.0],
  sunY: [0.42, 0.05, -0.15],
  sunSize: [0.0035, 0.006, 0.004],
  sunGlow: [1.0, 1.6, 0.6],
  sunLight: ['#fff1d8', '#ff9c5c', '#ff4a1a'],
  sunIntensity: [4.2, 1.8, 0.6],
  hemiSky: ['#b4dcff', '#9a6278', '#7a1a0c'],
  hemiGround: ['#4d8a3a', '#4a3020', '#2a0505'],
  hemiIntensity: [2.0, 0.9, 0.7],
  ground: ['#6cc257', '#7a6038', '#2c0a07'],
  /** Teinte multipliée à la texture photo du sol. */
  groundTint: ['#b4cf98', '#b8927a', '#3a1410'],
  road: ['#6c727c', '#4c4844', '#2a1814'],
  roadMirror: [0.04, 0.12, 0.28],
  foliage: ['#4d7d3a', '#d07a2e', '#3a1a10'],
  trunk: ['#6b4a2f', '#3a2a20', '#140806'],
  mountain: ['#7fb08a', '#6a4646', '#1c0606'],
  volcano: ['#5f9e62', '#6a4436', '#180505'],
  cloud: ['#ffffff', '#f0a890', '#2a1410'],
  envIntensity: [0.7, 0.5, 0.45],
} as const

/** 0 en plein jour, 1 dès qu'il fait sombre (crépuscule avancé et enfer). */
export const darkness = (w: number) => smooth(0.25, 0.6, w)
/** 0 hors enfer, 1 en plein enfer. */
export const hellness = (w: number) => smooth(0.6, 0.95, w)
