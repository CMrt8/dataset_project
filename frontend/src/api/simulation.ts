/**
 * Modèle de dégradation simulé, utilisé par le client mock.
 *
 * Calibré sur les ordres de grandeur observés dans le dataset
 * (notebook thomas_soh_exploration) :
 *  - perte moyenne par 100 cycles : LFP 0,78 / NMC 1,45 / NCA 1,55 / LMO 2,07 pt
 *  - dégradation non linéaire (accélère avec les cycles), NCA stable puis chute
 *  - vieillissement calendaire : ~ -7 pts entre < 1 an et > 4 ans à cycles égaux
 *  - stress (T > 35 °C, DoD > 85 %, charge rapide > 70 %) : +5 à +25 %
 *  - SOH borné entre 55 et 100
 */
import {
  EOL_SOH_PCT,
  SOH_MAX,
  SOH_MIN,
  type Chemistry,
  type FailureRisk,
  type PredictionInput,
  type PredictionResponse,
  type ReplacementInput,
  type ReplacementPoint,
  type ReplacementResponse,
} from './types'
import { projectAlongUsage } from '../lib/trajectory'

/** Perte de SOH (points) par 100 cycles, régime moyen. */
const RATE_PER_100_CYCLES: Record<Chemistry, number> = {
  LFP: 0.78,
  NMC: 1.45,
  NCA: 1.55,
  LMO: 2.07,
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

/** Facteur multiplicatif lié aux conditions d'usage (1 = usage nominal). */
function stressFactor(input: PredictionInput): number {
  const temp = input.avg_ambient_temp_c ?? 22
  const dod = input.avg_depth_of_discharge_pct ?? 65
  const fast = input.fast_charge_ratio ?? 0.3

  // Chaleur : au-delà de 25 °C la dégradation accélère, jusqu'à +18 % à 45 °C.
  // Froid : léger surcoût sous 5 °C (plating au lithium).
  const heat = 0.18 * clamp((temp - 25) / 20, 0, 1)
  const cold = 0.06 * clamp((5 - temp) / 15, 0, 1)
  // Profondeur de décharge : +12 % à 100 % de DoD par rapport à 60 %.
  const depth = 0.12 * clamp((dod - 60) / 40, -0.5, 1)
  // Charge rapide : +12 % quand tout est en charge rapide.
  const fastCharge = 0.12 * clamp((fast - 0.3) / 0.7, -0.4, 1)

  return 1 + heat + cold + depth + fastCharge
}

/** Facteur lié à la taille du pack : un gros pack est moins sollicité par cycle. */
function packFactor(packCapacityKwh: number): number {
  return 1 - 0.08 * clamp((packCapacityKwh - 70) / 50, -1, 1)
}

/**
 * Cycles équivalents : combine le compteur de cycles et l'énergie transitée
 * (energie / capacité ≈ cycles pleins équivalents) pour rester cohérent.
 */
function equivalentCycles(input: PredictionInput): number {
  const efc = input.total_energy_throughput_kwh / Math.max(input.pack_capacity_kwh, 1)
  return 0.75 * input.cycle_count + 0.25 * efc
}

/** Perte de SOH due aux cycles (non linéaire). */
function cycleLoss(chemistry: Chemistry, cycles: number): number {
  const rate = RATE_PER_100_CYCLES[chemistry]
  const c = Math.max(cycles, 0)
  // Terme principal, légèrement accélérant (exposant 1,1).
  const base = rate * Math.pow(c / 100, 1.1) * 0.8
  // NCA : plateau puis chute brutale autour de 1 400 cycles.
  const knee = chemistry === 'NCA' ? 7 * sigmoid((c - 1400) / 140) : 0
  // LMO : démarre plus fort dès les premiers cycles.
  const early = chemistry === 'LMO' ? 1.5 * (1 - Math.exp(-c / 250)) : 0
  return base + knee + early
}

/** Perte calendaire : ~1,8 pt/an, saturante après ~6 ans. */
function calendarLoss(ageDays: number): number {
  const years = Math.max(ageDays, 0) / 365
  return 11 * (1 - Math.exp(-years / 6))
}

/** SOH simulé pour une entrée, sans bruit. */
export function simulateSoh(input: PredictionInput): number {
  const cycles = equivalentCycles(input)
  const loss =
    cycleLoss(input.chemistry, cycles) * stressFactor(input) * packFactor(input.pack_capacity_kwh) +
    calendarLoss(input.battery_age_days)
  return clamp(SOH_MAX - loss, SOH_MIN, SOH_MAX)
}

/** Cycles restants avant de passer sous le seuil de fin de vie. */
export function simulateRul(input: PredictionInput, maxCycles = 6000): number {
  const current = simulateSoh(input)
  if (current < EOL_SOH_PCT) return 0
  // Recherche par pas de 10 cycles le long de la même trajectoire d'usage.
  const step = 10
  for (let extra = step; extra <= maxCycles; extra += step) {
    const soh = simulateSoh(projectAlongUsage(input, input.cycle_count + extra))
    if (soh < EOL_SOH_PCT) return extra
  }
  return maxCycles
}

/** Risque dérivé du SOH et du RUL (règles V1). */
export function deriveRisk(sohPct: number, rulCycles: number): FailureRisk {
  if (sohPct < EOL_SOH_PCT || rulCycles < 120) return 'High'
  if (sohPct < 86 || rulCycles < 400) return 'Medium'
  return 'Low'
}

const DAYS_PER_MONTH = 30.4375
const MAX_MONTHS = 70
const MAX_RELIABLE = 12

function addMonths(day: Date, months: number): string {
  const d = new Date(day.getFullYear(), day.getMonth() + months, 1)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day.getDate(), last))
  return d.toISOString().slice(0, 10)
}

/**
 * Date de remplacement simulée : même logique que le modèle réel (projection mois par mois
 * le long de l'usage, décalée pour passer par le SOH actuel, fourchette ±2 points à 12 mois
 * élargie en racine du temps au-delà), mais sur le SOH simulé.
 */
export function simulateReplacement(input: ReplacementInput, today = new Date()): ReplacementResponse {
  const soh0 = simulateSoh(input)
  const base: ReplacementResponse = {
    status: 'not_reached',
    soh_pct: Math.round(soh0 * 10) / 10,
    months: null,
    months_early: null,
    months_late: null,
    date: null,
    date_early: null,
    date_late: null,
    max_month: MAX_MONTHS,
    data_limit_years: 6,
    message: '',
    warning: null,
    curve: [],
  }
  if (soh0 <= EOL_SOH_PCT) return { ...base, status: 'already_below', max_month: null, message: 'Seuil déjà atteint ou dépassé.' }

  const cyclesPerMonth = input.battery_age_days > 0 ? (input.cycle_count / input.battery_age_days) * DAYS_PER_MONTH : 20
  const curve: ReplacementPoint[] = [{ month: 0, soh: soh0, soh_low: soh0, soh_high: soh0, extrapolated: false }]
  let central: number | null = null
  let early: number | null = null
  let late: number | null = null
  for (let m = 1; m <= MAX_MONTHS; m++) {
    const soh = simulateSoh(projectAlongUsage(input, input.cycle_count + m * cyclesPerMonth))
    const margin = 2 * Math.sqrt(Math.max(m, 1) / MAX_RELIABLE) * Math.min(1, m / MAX_RELIABLE + 0.5)
    const low = clamp(soh - margin, 0, 100)
    const high = clamp(soh + margin, 0, 100)
    curve.push({ month: m, soh, soh_low: low, soh_high: high, extrapolated: m > MAX_RELIABLE })
    if (early === null && low <= EOL_SOH_PCT) early = m
    if (central === null && soh <= EOL_SOH_PCT) central = m
    if (late === null && high <= EOL_SOH_PCT) late = m
  }
  const warning = central === null || central > MAX_RELIABLE ? 'Fourchette indicative, non validée au-delà de 12 mois.' : null
  return {
    ...base,
    status: central === null ? 'not_reached' : 'reached',
    months: central,
    months_early: early,
    months_late: late,
    date: central === null ? null : addMonths(today, central),
    date_early: early === null ? null : addMonths(today, early),
    date_late: late === null ? null : addMonths(today, late),
    message: central === null ? `Seuil de ${EOL_SOH_PCT} % non atteint sur ${MAX_MONTHS} mois.` : `Seuil estimé dans ${central} mois.`,
    warning,
    curve,
  }
}

export function simulatePrediction(input: PredictionInput): PredictionResponse {
  const soh = simulateSoh(input)
  const rul = simulateRul(input)
  return {
    soh_pct: Math.round(soh * 10) / 10,
    rul_cycles: rul,
    failure_risk: deriveRisk(soh, rul),
  }
}
