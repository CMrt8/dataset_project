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

export function simulatePrediction(input: PredictionInput): PredictionResponse {
  const soh = simulateSoh(input)
  const rul = simulateRul(input)
  return {
    soh_pct: Math.round(soh * 10) / 10,
    rul_cycles: rul,
    failure_risk: deriveRisk(soh, rul),
  }
}
