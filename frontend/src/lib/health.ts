import { EOL_SOH_PCT, SOH_MIN, type FailureRisk } from '../api/types'

/** Couleurs de santé (vert -> orange -> rouge). */
export const HEALTH_COLORS = {
  good: '#22c55e',
  mid: '#f59e0b',
  bad: '#ef4444',
} as const

export const RISK_META: Record<FailureRisk, { label: string; color: string; hint: string }> = {
  // Le modèle V1 (Fabian) est binaire : « Low » = pas de risque, « Medium » = à risque.
  Low: { label: 'Pas de risque', color: HEALTH_COLORS.good, hint: 'Batterie saine, usage nominal.' },
  Medium: { label: 'À risque', color: HEALTH_COLORS.bad, hint: 'Risque de casse : surveiller la batterie de près.' },
  High: { label: 'Risque élevé', color: HEALTH_COLORS.bad, hint: 'Fin de vie proche ou atteinte.' },
}

/** État affiché tant que le modèle de risque n'est pas déployé (`failure_risk: null`). */
export const RISK_PENDING = {
  label: 'Bientôt disponible',
  color: '#8d9bb3',
  hint: 'Le modèle de risque de casse arrive dans la prochaine version.',
} as const

/** Libellé, couleur et aide pour un risque, y compris l'état « bientôt disponible ». */
export function riskMeta(risk: FailureRisk | null | undefined): { label: string; color: string; hint: string } {
  return risk ? RISK_META[risk] : RISK_PENDING
}

/** Durée d'usage courant correspondant à un nombre de cycles (~300 cycles par an). */
export function cyclesToDuration(cycles: number): string {
  if (cycles <= 0) return 'seuil de fin de vie atteint'
  const years = cycles / 300
  return years < 1 ? `≈ ${Math.round(years * 12)} mois` : `≈ ${years.toFixed(1).replace('.', ',')} ans`
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  const r = Math.round(r1 + (r2 - r1) * t)
  const g = Math.round(g1 + (g2 - g1) * t)
  const bb = Math.round(b1 + (b2 - b1) * t)
  return `#${((1 << 24) | (r << 16) | (g << 8) | bb).toString(16).slice(1)}`
}

/**
 * Couleur d'un SOH : vert au-dessus de 94, dégradé vers l'orange jusqu'à 86,
 * puis vers le rouge au seuil de fin de vie (80), rouge sombre en dessous.
 */
export function sohColor(soh: number): string {
  if (soh >= 94) return HEALTH_COLORS.good
  if (soh >= 86) return mix(HEALTH_COLORS.mid, HEALTH_COLORS.good, (soh - 86) / 8)
  if (soh >= EOL_SOH_PCT) return mix(HEALTH_COLORS.bad, HEALTH_COLORS.mid, (soh - EOL_SOH_PCT) / 6)
  const t = Math.max(0, soh - SOH_MIN) / (EOL_SOH_PCT - SOH_MIN)
  return mix('#7f1d1d', HEALTH_COLORS.bad, t)
}

/** Version assombrie d'une couleur hex (t = 0 inchangée, 1 = noir). */
export function darken(hex: string, t: number): string {
  return mix(hex, '#000000', t)
}

export const fmtInt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
export const fmtDec = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
