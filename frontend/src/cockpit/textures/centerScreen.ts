/**
 * Écran de droite du cockpit (format 4:3), dessiné en Canvas 2D : c'est ici qu'on règle, jamais
 * qu'on lit. Deux onglets — « Voiture » (six profils) et « Réglages » (chimie et six curseurs).
 * La prédiction n'y figure pas : elle se lit sur l'écran de gauche (voir painters.ts).
 * Coordonnées logiques 1024 × 768 ; le canvas réel est 1,5× plus dense pour la netteté.
 */
import { CHEMISTRIES, INPUT_RANGES, rangeFor, type PredictionInput } from '../../api/types'
import { fmtInt } from '../../lib/health'
import { CARS, fmtKm } from '../cars'

export const SCREEN_W = 1024
export const SCREEN_H = 768
export const SCREEN_DPR = 1.5
/** Taille physique dans la scène, en mètres (4:3). */
export const SCREEN_WORLD = { w: 0.5, h: 0.375 }

const MONO = '"JetBrains Mono", ui-monospace, monospace'
const SANS = '"Space Grotesk", system-ui, sans-serif'

export type Tab = 'voiture' | 'reglages'
export const TABS: { id: Tab; label: string }[] = [
  { id: 'voiture', label: 'Voiture' },
  { id: 'reglages', label: 'Réglages' },
]

export type SliderKey = Exclude<keyof typeof INPUT_RANGES, 'total_energy_throughput_kwh'>

const years = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/**
 * Six curseurs : l'énergie transitée n'en a pas, elle est déduite des cycles et de la capacité
 * (voir `withEnergy` dans cars.ts).
 */
export const SLIDER_ROWS: { key: SliderKey; label: string; value: (v: number) => string; unit: string }[] = [
  { key: 'cycle_count', label: 'Cycles de charge', value: (v) => fmtInt.format(v), unit: '' },
  { key: 'battery_age_days', label: 'Âge de la batterie', value: (v) => years.format(v / 365), unit: 'ans' },
  { key: 'pack_capacity_kwh', label: 'Capacité du pack', value: (v) => String(v), unit: 'kWh' },
  { key: 'avg_ambient_temp_c', label: 'Température moyenne', value: (v) => String(v), unit: '°C' },
  { key: 'avg_depth_of_discharge_pct', label: 'Profondeur de décharge', value: (v) => String(v), unit: '%' },
  { key: 'fast_charge_ratio', label: 'Part de charge rapide', value: (v) => String(Math.round(v * 100)), unit: '%' },
]

export const CHEMISTRY_NOTES: Record<string, string> = {
  LFP: 'très endurante',
  NMC: 'équilibrée',
  NCA: 'stable puis chute',
  LMO: 'se dégrade vite',
}

/** Géométrie de l'interface (coordonnées logiques). */
export const L = {
  header: 88,
  tab: { x: 28, y: 18, w: 190, h: 52, gap: 12 },
  reset: { x: 696, y: 18, w: 300, h: 52 },
  car: { x: 28, y: 104, w: 968, h: 98, gap: 10 },
  chip: { x: 28, y: 108, w: 233, h: 64, gap: 12 },
  row: { y: 196, h: 94 },
  track: { x: 28, w: 968 },
}

export function sliderValue(input: PredictionInput, key: SliderKey): number {
  const v = input[key]
  if (typeof v === 'number') return v
  if (key === 'avg_ambient_temp_c') return 22
  if (key === 'avg_depth_of_discharge_pct') return 65
  return 0.3
}

export function sliderFrac(px: number): number {
  return Math.max(0, Math.min(1, (px - L.track.x - 16) / (L.track.w - 32)))
}

export type ScreenHit =
  | { kind: 'tab'; tab: Tab }
  | { kind: 'car'; index: number }
  | { kind: 'chemistry'; index: number }
  | { kind: 'slider'; index: number; frac: number }
  | { kind: 'reset' }
  | null

export function hitTest(px: number, py: number, tab: Tab): ScreenHit {
  if (py < L.header) {
    for (let i = 0; i < TABS.length; i++) {
      const x = L.tab.x + i * (L.tab.w + L.tab.gap)
      if (px >= x && px <= x + L.tab.w) return { kind: 'tab', tab: TABS[i].id }
    }
    if (tab === 'reglages' && px >= L.reset.x) return { kind: 'reset' }
    return null
  }
  if (tab === 'voiture') {
    const i = Math.floor((py - L.car.y) / (L.car.h + L.car.gap))
    if (i >= 0 && i < CARS.length && py <= L.car.y + i * (L.car.h + L.car.gap) + L.car.h) return { kind: 'car', index: i }
    return null
  }
  if (py >= L.chip.y && py <= L.chip.y + L.chip.h) {
    const i = Math.floor((px - L.chip.x) / (L.chip.w + L.chip.gap))
    if (i >= 0 && i < CHEMISTRIES.length && px <= L.chip.x + i * (L.chip.w + L.chip.gap) + L.chip.w) return { kind: 'chemistry', index: i }
    return null
  }
  // Toute la ligne d'un curseur est une zone de saisie.
  const i = Math.floor((py - L.row.y) / L.row.h)
  if (i >= 0 && i < SLIDER_ROWS.length) return { kind: 'slider', index: i, frac: sliderFrac(px) }
  return null
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export interface ScreenData {
  input: PredictionInput
  power: number
  accent: string
  /** Ligne de curseur en cours de manipulation (-1 sinon). */
  active: number
  tab: Tab
  /** Voiture choisie (indice dans CARS). */
  car: number
  /** Les réglages ne sont plus ceux de la voiture. */
  modified: boolean
}

export function paintBigScreen(ctx: CanvasRenderingContext2D, d: ScreenData) {
  ctx.setTransform(SCREEN_DPR, 0, 0, SCREEN_DPR, 0, 0)
  ctx.clearRect(0, 0, SCREEN_W, SCREEN_H)
  ctx.fillStyle = '#03050a'
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
  if (d.power <= 0.01) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, d.power)
  const { input, accent } = d

  // ---------- En-tête : les deux onglets ----------
  TABS.forEach((t, i) => {
    const x = L.tab.x + i * (L.tab.w + L.tab.gap)
    const on = d.tab === t.id
    rr(ctx, x, L.tab.y, L.tab.w, L.tab.h, 26)
    ctx.fillStyle = on ? `${accent}2e` : '#0a0f19'
    ctx.fill()
    ctx.strokeStyle = on ? accent : '#1c2537'
    ctx.lineWidth = on ? 2.5 : 1.5
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = on ? '#ffffff' : '#8d9bb3'
    ctx.font = `600 22px ${SANS}`
    ctx.fillText(t.label, x + L.tab.w / 2, L.tab.y + 34)
  })
  ctx.textAlign = 'right'
  if (d.tab === 'reglages' && d.modified) {
    rr(ctx, L.reset.x, L.reset.y, L.reset.w, L.reset.h, 26)
    ctx.strokeStyle = '#273248'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#c3cbd9'
    ctx.font = `500 19px ${SANS}`
    ctx.fillText('↺  Valeurs de la voiture', L.reset.x + L.reset.w / 2, L.reset.y + 33)
  } else {
    ctx.fillStyle = '#56637c'
    ctx.font = `400 18px ${SANS}`
    ctx.fillText(d.tab === 'voiture' ? 'Profils illustratifs' : CARS[d.car].name, SCREEN_W - 28, L.tab.y + 33)
  }
  ctx.strokeStyle = '#111827'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, L.header)
  ctx.lineTo(SCREEN_W, L.header)
  ctx.stroke()

  if (d.tab === 'voiture') paintCars(ctx, d)
  else paintSettings(ctx, input, accent, d.active)
  ctx.restore()
}

/** Onglet « Voiture » : six profils, aucune prédiction. */
function paintCars(ctx: CanvasRenderingContext2D, d: ScreenData) {
  CARS.forEach((c, i) => {
    const { x, w, h } = L.car
    const y = L.car.y + i * (h + L.car.gap)
    const on = d.car === i
    rr(ctx, x, y, w, h, 16)
    ctx.fillStyle = on ? `${d.accent}22` : '#0a0f19'
    ctx.fill()
    ctx.strokeStyle = on ? d.accent : '#1c2537'
    ctx.lineWidth = on ? 2.5 : 1.5
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.fillStyle = on ? '#ffffff' : '#dbe2ec'
    ctx.font = `600 28px ${SANS}`
    ctx.fillText(c.name, x + 26, y + 42)
    ctx.fillStyle = '#8a96ad'
    ctx.font = `400 20px ${SANS}`
    ctx.fillText(on && d.modified ? `${c.usage} · réglages modifiés` : c.usage, x + 26, y + 74)
    ctx.textAlign = 'right'
    ctx.fillStyle = on ? '#ffffff' : '#dbe2ec'
    ctx.font = `600 28px ${MONO}`
    ctx.fillText(fmtKm(c), x + w - 26, y + 43)
    ctx.fillStyle = '#6b7891'
    ctx.font = `500 17px ${MONO}`
    ctx.fillText(`${c.input.chemistry} · ${c.input.pack_capacity_kwh} kWh`, x + w - 26, y + 74)
  })
}

/** Onglet « Réglages » : la chimie, puis six curseurs partant des valeurs de la voiture. */
function paintSettings(ctx: CanvasRenderingContext2D, input: PredictionInput, accent: string, active: number) {
  CHEMISTRIES.forEach((c, i) => {
    const x = L.chip.x + i * (L.chip.w + L.chip.gap)
    const on = input.chemistry === c
    rr(ctx, x, L.chip.y, L.chip.w, L.chip.h, 14)
    ctx.fillStyle = on ? `${accent}26` : '#0a0f19'
    ctx.fill()
    ctx.strokeStyle = on ? accent : '#1c2537'
    ctx.lineWidth = on ? 2.5 : 1.5
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.fillStyle = on ? '#ffffff' : '#c3cbd9'
    ctx.font = `700 24px ${MONO}`
    ctx.fillText(c, x + 16, L.chip.y + 40)
    ctx.fillStyle = '#6b7891'
    ctx.font = `400 16px ${SANS}`
    ctx.fillText(CHEMISTRY_NOTES[c], x + 76, L.chip.y + 39)
  })

  const { x: tx0, w: tw } = L.track
  SLIDER_ROWS.forEach((row, i) => {
    const top = L.row.y + i * L.row.h
    const r = rangeFor(row.key, input.chemistry)
    const v = sliderValue(input, row.key)
    const frac = (v - r.min) / (r.max - r.min)
    const isActive = active === i
    ctx.textAlign = 'left'
    ctx.fillStyle = isActive ? '#ffffff' : '#aab4c6'
    ctx.font = `500 22px ${SANS}`
    ctx.fillText(row.key === 'pack_capacity_kwh' ? `${row.label} · ${r.min} à ${r.max}` : row.label, tx0, top + 34)
    ctx.textAlign = 'right'
    ctx.font = `400 18px ${SANS}`
    const uw = row.unit ? ctx.measureText(row.unit).width + 10 : 0
    ctx.fillStyle = '#6b7891'
    if (row.unit) ctx.fillText(row.unit, tx0 + tw, top + 34)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 32px ${MONO}`
    ctx.fillText(row.value(v), tx0 + tw - uw, top + 36)

    const ty = top + 66
    ctx.lineCap = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = '#141b2a'
    ctx.beginPath()
    ctx.moveTo(tx0 + 16, ty)
    ctx.lineTo(tx0 + tw - 16, ty)
    ctx.stroke()
    const tx = tx0 + 16 + (tw - 32) * frac
    const grad = ctx.createLinearGradient(tx0, 0, tx, 0)
    grad.addColorStop(0, `${accent}66`)
    grad.addColorStop(1, accent)
    ctx.strokeStyle = grad
    ctx.beginPath()
    ctx.moveTo(tx0 + 16, ty)
    ctx.lineTo(Math.max(tx0 + 16.1, tx), ty)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(tx, ty, isActive ? 18 : 15, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = accent
    ctx.shadowBlur = isActive ? 22 : 10
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 3
    ctx.strokeStyle = accent
    ctx.stroke()
  })
}
