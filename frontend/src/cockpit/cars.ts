/**
 * Voitures proposées dans le cockpit : six profils illustratifs, décrits sans nom de modèle
 * (choix du 3/12). Les valeurs sont construites, pas mesurées ; elles restent dans les plages
 * du dataset (âge ≤ 2 200 jours, cycles ≤ 3 000, capacité selon la chimie).
 *
 * Passage des kilomètres aux données : énergie transitée = kilomètres × consommation
 * (0,15 à 0,19 kWh/km) ; cycles = énergie ÷ (capacité × 0,9), la relation du dataset.
 */
import type { PredictionInput } from '../api/types'

export interface Car {
  id: string
  /** Type et année, ex. « Citadine · 2021 ». */
  name: string
  /** Usage, en quelques mots. */
  usage: string
  km: number
  input: PredictionInput
}

/** Énergie transitée déduite des cycles et de la capacité (un cycle ≈ 90 % du pack). */
export function energyFor(cycles: number, packKwh: number): number {
  return Math.min(200_000, Math.round(cycles * packKwh * 0.9))
}

/** Recalcule l'énergie transitée d'une entrée : elle n'a pas de curseur, elle suit cycles et capacité. */
export function withEnergy(input: PredictionInput): PredictionInput {
  const kwh = energyFor(input.cycle_count, input.pack_capacity_kwh)
  return kwh === input.total_energy_throughput_kwh ? input : { ...input, total_energy_throughput_kwh: kwh }
}

function car(
  id: string,
  name: string,
  usage: string,
  km: number,
  chemistry: PredictionInput['chemistry'],
  pack: number,
  cycles: number,
  ageDays: number,
  tempC: number,
  dodPct: number,
  fastRatio: number,
): Car {
  return {
    id,
    name,
    usage,
    km,
    input: {
      chemistry,
      cycle_count: cycles,
      battery_age_days: ageDays,
      total_energy_throughput_kwh: energyFor(cycles, pack),
      pack_capacity_kwh: pack,
      avg_ambient_temp_c: tempC,
      avg_depth_of_discharge_pct: dodPct,
      fast_charge_ratio: fastRatio,
    },
  }
}

export const CARS: readonly Car[] = [
  car('familiale', 'Familiale · 2024', 'Recharge à domicile', 45_000, 'NMC', 87, 100, 900, 14, 50, 0.1),
  car('berline-vtc', 'Berline VTC · 2021', 'Recharge rapide tous les jours', 300_000, 'LFP', 60, 830, 2000, 17, 80, 0.7),
  car('citadine', 'Citadine · 2021', 'Petits trajets en ville', 110_000, 'LMO', 40, 490, 2000, 15, 70, 0.2),
  car('taxi-sud', 'Taxi compact · 2020', 'Taxi dans le Sud', 400_000, 'NMC', 64, 1110, 2200, 24, 85, 0.6),
  car('routiere', 'Grande routière · 2021', 'Navette longue distance', 650_000, 'NCA', 100, 1370, 2000, 20, 85, 0.85),
  car('citadine-taxi', 'Citadine taxi · 2020', 'Jour et nuit, climat très chaud', 600_000, 'LMO', 40, 2670, 2200, 38, 95, 0.9),
]

const KEYS: (keyof PredictionInput)[] = [
  'chemistry',
  'cycle_count',
  'battery_age_days',
  'pack_capacity_kwh',
  'avg_ambient_temp_c',
  'avg_depth_of_discharge_pct',
  'fast_charge_ratio',
]

/** Vrai si les réglages ne sont plus ceux de la voiture choisie. */
export function isModified(car: Car, input: PredictionInput): boolean {
  return KEYS.some((k) => car.input[k] !== input[k])
}

const km = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
export function fmtKm(car: Car): string {
  return `${km.format(car.km)} km`
}
