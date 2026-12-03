/**
 * Grand écran central façon Tesla (format 4:3), dessiné en Canvas 2D.
 * Coordonnées logiques 1024 × 768 ; le canvas réel est 1,5× plus dense pour la netteté.
 * Trois colonnes : chimie + scénarios | capteurs | prédiction.
 */
import {
  CHEMISTRIES,
  EOL_SOH_PCT,
  INPUT_RANGES,
  rangeFor,
  SOH_MAX,
  SOH_MIN,
  type CurvePoint,
  type PredictionInput,
  type PredictionResponse,
} from '../../api/types'
import { fmtDec, fmtInt, riskMeta, sohColor } from '../../lib/health'

export const SCREEN_W = 1024
export const SCREEN_H = 768
export const SCREEN_DPR = 1.5
/** Taille physique dans la scène, en mètres (4:3). */
export const SCREEN_WORLD = { w: 0.5, h: 0.375 }

const MONO = '"JetBrains Mono", ui-monospace, monospace'
const SANS = '"Space Grotesk", system-ui, sans-serif'

export type SliderKey = keyof typeof INPUT_RANGES

export const SLIDER_ROWS: { key: SliderKey; label: string; value: (v: number) => string; unit: string }[] = [
  { key: 'cycle_count', label: 'Cycles de charge', value: (v) => fmtInt.format(v), unit: '' },
  { key: 'battery_age_days', label: 'Âge de la batterie', value: (v) => fmtInt.format(v), unit: 'jours' },
  { key: 'total_energy_throughput_kwh', label: 'Énergie transitée', value: (v) => fmtInt.format(v), unit: 'kWh' },
  { key: 'pack_capacity_kwh', label: 'Capacité du pack', value: (v) => String(v), unit: 'kWh' },
  { key: 'avg_ambient_temp_c', label: 'Température ambiante', value: (v) => String(v), unit: '°C' },
  { key: 'avg_depth_of_discharge_pct', label: 'Profondeur de décharge', value: (v) => String(v), unit: '%' },
  { key: 'fast_charge_ratio', label: 'Charge rapide', value: (v) => String(Math.round(v * 100)), unit: '%' },
]

export const PRESETS: { label: string; patch: Partial<PredictionInput> }[] = [
  { label: 'Neuve', patch: { cycle_count: 40, battery_age_days: 60, total_energy_throughput_kwh: 2_000 } },
  { label: 'Mi-vie', patch: { cycle_count: 900, battery_age_days: 1_000, total_energy_throughput_kwh: 50_000 } },
  { label: 'Usée', patch: { cycle_count: 1_700, battery_age_days: 1_700, total_energy_throughput_kwh: 95_000 } },
  { label: 'Fin de vie', patch: { cycle_count: 2_500, battery_age_days: 2_100, total_energy_throughput_kwh: 150_000, avg_ambient_temp_c: 36, fast_charge_ratio: 0.8 } },
]

/** Géométrie de l'interface (coordonnées logiques). */
export const L = {
  header: 64,
  left: { x: 28, w: 236 },
  center: { x: 300, w: 388 },
  right: { x: 724, w: 272 },
  chip: { y: 120, h: 62, gap: 74 },
  preset: { y: 470, h: 50, w: 112, gapX: 124, gapY: 62 },
  reset: { y: 600, h: 40 },
  row: { y: 118, h: 88 },
}

export function sliderValue(input: PredictionInput, key: SliderKey): number {
  const v = input[key]
  if (typeof v === 'number') return v
  if (key === 'avg_ambient_temp_c') return 22
  if (key === 'avg_depth_of_discharge_pct') return 65
  return 0.3
}

export function sliderFrac(px: number): number {
  return Math.max(0, Math.min(1, (px - L.center.x) / L.center.w))
}

export type ScreenHit =
  | { kind: 'slider'; index: number; frac: number }
  | { kind: 'chemistry'; index: number }
  | { kind: 'preset'; index: number }
  | { kind: 'reset' }
  | null

export function hitTest(px: number, py: number): ScreenHit {
  if (py < L.header) return null
  // Colonne gauche
  if (px >= L.left.x - 10 && px <= L.left.x + L.left.w + 10) {
    for (let i = 0; i < 4; i++) {
      const y = L.chip.y + i * L.chip.gap
      if (py >= y && py <= y + L.chip.h) return { kind: 'chemistry', index: i }
    }
    for (let i = 0; i < PRESETS.length; i++) {
      const x = L.left.x + (i % 2) * L.preset.gapX
      const y = L.preset.y + Math.floor(i / 2) * L.preset.gapY
      if (px >= x && px <= x + L.preset.w && py >= y && py <= y + L.preset.h) return { kind: 'preset', index: i }
    }
    if (py >= L.reset.y && py <= L.reset.y + L.reset.h) return { kind: 'reset' }
    return null
  }
  // Colonne centrale : toute la ligne est une zone de saisie
  if (px >= L.center.x - 20 && px <= L.center.x + L.center.w + 20) {
    const i = Math.floor((py - L.row.y) / L.row.h)
    if (i >= 0 && i < SLIDER_ROWS.length) return { kind: 'slider', index: i, frac: sliderFrac(px) }
  }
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

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, accent: string) {
  ctx.fillStyle = accent
  ctx.font = `600 15px ${MONO}`
  ctx.textAlign = 'left'
  ctx.fillText(text.split('').join(String.fromCharCode(8202)), x, y)
}

export interface ScreenData {
  input: PredictionInput
  prediction: PredictionResponse | null
  curve: CurvePoint[]
  power: number
  accent: string
  /** Ligne de curseur en cours de manipulation (-1 sinon). */
  active: number
  mode: 'mock' | 'api'
}

export function paintBigScreen(ctx: CanvasRenderingContext2D, d: ScreenData) {
  ctx.setTransform(SCREEN_DPR, 0, 0, SCREEN_DPR, 0, 0)
  ctx.clearRect(0, 0, SCREEN_W, SCREEN_H)
  ctx.fillStyle = '#03050a'
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
  if (d.power <= 0.01) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, d.power)
  const { input, prediction: p, accent } = d

  // En-tête
  ctx.fillStyle = '#eef2f8'
  ctx.font = `600 22px ${SANS}`
  ctx.textAlign = 'left'
  ctx.fillText('Batterie', 28, 41)
  ctx.fillStyle = '#56637c'
  ctx.font = `400 17px ${SANS}`
  ctx.fillText('capteurs et prédiction en direct', 128, 41)
  ctx.textAlign = 'right'
  ctx.font = `500 15px ${MONO}`
  ctx.fillStyle = d.mode === 'api' ? '#22c55e' : '#a78bfa'
  ctx.fillText(d.mode === 'api' ? '● API CONNECTÉE' : '● SIMULATION', SCREEN_W - 28, 41)
  ctx.strokeStyle = '#111827'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, L.header)
  ctx.lineTo(SCREEN_W, L.header)
  ctx.moveTo(L.center.x - 18, L.header + 16)
  ctx.lineTo(L.center.x - 18, SCREEN_H - 24)
  ctx.moveTo(L.right.x - 18, L.header + 16)
  ctx.lineTo(L.right.x - 18, SCREEN_H - 24)
  ctx.stroke()

  // ---------- Colonne gauche : chimie + scénarios ----------
  label(ctx, 'CHIMIE', L.left.x, 102, accent)
  const notes: Record<string, string> = { LFP: 'très endurante', NMC: 'équilibrée', NCA: 'stable puis chute', LMO: 'se dégrade vite' }
  CHEMISTRIES.forEach((c, i) => {
    const y = L.chip.y + i * L.chip.gap
    const on = input.chemistry === c
    rr(ctx, L.left.x, y, L.left.w, L.chip.h, 14)
    ctx.fillStyle = on ? `${accent}26` : '#0a0f19'
    ctx.fill()
    ctx.strokeStyle = on ? accent : '#1c2537'
    ctx.lineWidth = on ? 2.5 : 1.5
    ctx.stroke()
    ctx.textAlign = 'left'
    ctx.fillStyle = on ? '#ffffff' : '#c3cbd9'
    ctx.font = `700 24px ${MONO}`
    ctx.fillText(c, L.left.x + 18, y + 38)
    ctx.fillStyle = '#6b7891'
    ctx.font = `400 15px ${SANS}`
    ctx.fillText(notes[c], L.left.x + 92, y + 37)
  })

  label(ctx, 'SCÉNARIOS', L.left.x, 452, accent)
  PRESETS.forEach((pr, i) => {
    const x = L.left.x + (i % 2) * L.preset.gapX
    const y = L.preset.y + Math.floor(i / 2) * L.preset.gapY
    rr(ctx, x, y, L.preset.w, L.preset.h, 25)
    ctx.fillStyle = '#0a0f19'
    ctx.fill()
    ctx.strokeStyle = '#273248'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#dbe2ec'
    ctx.font = `500 18px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(pr.label, x + L.preset.w / 2, y + 32)
  })
  ctx.textAlign = 'left'
  ctx.fillStyle = '#6b7891'
  ctx.font = `500 17px ${SANS}`
  ctx.fillText('↺  Réinitialiser', L.left.x + 4, L.reset.y + 26)

  // ---------- Colonne centrale : capteurs ----------
  label(ctx, 'CAPTEURS', L.center.x, 102, accent)
  SLIDER_ROWS.forEach((row, i) => {
    const top = L.row.y + i * L.row.h
    const r = rangeFor(row.key, input.chemistry)
    const v = sliderValue(input, row.key)
    const frac = (v - r.min) / (r.max - r.min)
    const isActive = d.active === i
    ctx.textAlign = 'left'
    ctx.fillStyle = isActive ? '#ffffff' : '#aab4c6'
    ctx.font = `500 19px ${SANS}`
    ctx.fillText(row.key === 'pack_capacity_kwh' ? `${row.label} · ${r.min}–${r.max}` : row.label, L.center.x, top + 28)
    ctx.textAlign = 'right'
    const unitW = row.unit ? ctx.measureText(row.unit).width : 0
    ctx.font = `400 15px ${SANS}`
    const uw = row.unit ? ctx.measureText(row.unit).width + 8 : 0
    void unitW
    ctx.fillStyle = '#6b7891'
    if (row.unit) ctx.fillText(row.unit, L.center.x + L.center.w, top + 28)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 28px ${MONO}`
    ctx.fillText(row.value(v), L.center.x + L.center.w - uw, top + 30)

    const ty = top + 60
    ctx.lineCap = 'round'
    ctx.lineWidth = 8
    ctx.strokeStyle = '#141b2a'
    ctx.beginPath()
    ctx.moveTo(L.center.x, ty)
    ctx.lineTo(L.center.x + L.center.w, ty)
    ctx.stroke()
    const tx = L.center.x + L.center.w * frac
    const grad = ctx.createLinearGradient(L.center.x, 0, tx, 0)
    grad.addColorStop(0, `${accent}66`)
    grad.addColorStop(1, accent)
    ctx.strokeStyle = grad
    ctx.beginPath()
    ctx.moveTo(L.center.x, ty)
    ctx.lineTo(Math.max(L.center.x + 0.1, tx), ty)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(tx, ty, isActive ? 17 : 14, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = accent
    ctx.shadowBlur = isActive ? 22 : 10
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 3
    ctx.strokeStyle = accent
    ctx.stroke()
  })

  // ---------- Colonne droite : prédiction ----------
  label(ctx, 'PRÉDICTION', L.right.x, 102, accent)
  const soh = p?.soh_pct ?? 100
  const sc = sohColor(soh)
  const cx = L.right.x + L.right.w / 2
  const cy = 236
  const R = 102
  const a0 = Math.PI * 0.75
  const a1 = Math.PI * 2.25
  ctx.lineCap = 'round'
  ctx.lineWidth = 18
  ctx.strokeStyle = '#141b2a'
  ctx.beginPath()
  ctx.arc(cx, cy, R, a0, a1)
  ctx.stroke()
  const frac = Math.max(0, Math.min(1, (soh - SOH_MIN) / (SOH_MAX - SOH_MIN)))
  ctx.strokeStyle = sc
  ctx.shadowColor = sc
  ctx.shadowBlur = 18
  ctx.beginPath()
  ctx.arc(cx, cy, R, a0, a0 + (a1 - a0) * frac)
  ctx.stroke()
  ctx.shadowBlur = 0
  const eolA = a0 + (a1 - a0) * ((EOL_SOH_PCT - SOH_MIN) / (SOH_MAX - SOH_MIN))
  ctx.strokeStyle = '#ef4444'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(cx + Math.cos(eolA) * (R - 14), cy + Math.sin(eolA) * (R - 14))
  ctx.lineTo(cx + Math.cos(eolA) * (R + 14), cy + Math.sin(eolA) * (R + 14))
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 52px ${MONO}`
  ctx.fillText(fmtDec.format(soh), cx, cy + 16)
  ctx.fillStyle = '#6b7891'
  ctx.font = `500 15px ${MONO}`
  ctx.fillText('SOH  %', cx, cy + 44)

  // Risque de casse ; null = modèle pas encore déployé (« bientôt disponible »).
  const risk = p?.failure_risk ?? null
  const meta = riskMeta(risk)
  rr(ctx, L.right.x, 372, L.right.w, 48, 24)
  ctx.fillStyle = `${meta.color}22`
  ctx.fill()
  ctx.strokeStyle = `${meta.color}99`
  ctx.lineWidth = 1.5
  if (!risk) ctx.setLineDash([6, 5])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = meta.color
  ctx.font = `600 19px ${SANS}`
  ctx.fillText(risk ? `●  ${meta.label}` : `Risque · ${meta.label.toLowerCase()}`, cx, 403)

  const rul = p?.rul_cycles ?? 0
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 38px ${MONO}`
  ctx.fillText(p?.rul_cycles == null ? '—' : fmtInt.format(rul), L.right.x, 482)
  ctx.fillStyle = '#6b7891'
  ctx.font = `500 13px ${MONO}`
  ctx.fillText('RUL · CYCLES', L.right.x, 506)
  const years = rul / 300
  ctx.textAlign = 'right'
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 38px ${MONO}`
  ctx.fillText(rul === 0 ? '0' : years < 1 ? `${Math.round(years * 12)} m` : `${years.toFixed(1).replace('.', ',')} a`, L.right.x + L.right.w, 482)
  ctx.fillStyle = '#6b7891'
  ctx.font = `500 13px ${MONO}`
  ctx.fillText('USAGE COURANT', L.right.x + L.right.w, 506)

  // Mini-courbe de dégradation
  const bx = L.right.x
  const by = 536
  const bw = L.right.w
  const bh = 196
  rr(ctx, bx, by, bw, bh, 12)
  ctx.fillStyle = '#060a12'
  ctx.fill()
  ctx.strokeStyle = '#141b2a'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#56637c'
  ctx.font = `500 12px ${MONO}`
  ctx.textAlign = 'left'
  ctx.fillText('SOH vs CYCLES', bx + 12, by + 22)
  const curve = d.curve
  if (curve.length > 1) {
    const px0 = bx + 12
    const px1 = bx + bw - 12
    const py0 = by + 34
    const py1 = by + bh - 14
    const maxC = curve[curve.length - 1].cycle_count || 1
    const X = (c: number) => px0 + ((px1 - px0) * c) / maxC
    const Y = (s: number) => py1 - ((py1 - py0) * (s - SOH_MIN)) / (SOH_MAX - SOH_MIN)
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = '#ef444499'
    ctx.beginPath()
    ctx.moveTo(px0, Y(EOL_SOH_PCT))
    ctx.lineTo(px1, Y(EOL_SOH_PCT))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.beginPath()
    curve.forEach((pt, i) => (i ? ctx.lineTo(X(pt.cycle_count), Y(pt.soh_pct)) : ctx.moveTo(X(pt.cycle_count), Y(pt.soh_pct))))
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(X(input.cycle_count), Y(soh), 8, 0, Math.PI * 2)
    ctx.fillStyle = sc
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#03050a'
    ctx.stroke()
  }
  ctx.restore()
}
