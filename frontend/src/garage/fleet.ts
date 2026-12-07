/**
 * Flotte de la vue voiture : six véhicules professionnels (choix du 3/12), décrits sans nom de modèle.
 * Profils construits, pas mesurés, dans les plages du dataset : capacité dans la plage de la chimie,
 * âge ≤ 2 200 jours, cycles ≤ 3 000, énergie transitée = cycles × capacité × 0,9.
 *
 * Passage des kilomètres aux cycles : énergie = kilomètres × consommation (0,15 kWh/km pour une citadine,
 * 0,19 pour un SUV, 0,28 pour un fourgon, 0,35 pour un camion léger), puis cycles = énergie ÷ (capacité × 0,9).
 *
 * Pour une future vue « parc automobile », il suffira de remplacer ce tableau par la flotte réelle.
 */
import type { PredictionInput } from '../api/types'
import { energyFor, type Car } from '../cockpit/cars'

/** Silhouette 3D du véhicule (voir CarModel.tsx). */
export type ModelKey = 'berline' | 'compacte' | 'taxi' | 'suv' | 'fourgon' | 'camion'

export interface Vehicle extends Car {
  model: ModelKey
  /** Couleur de carrosserie. */
  paint: string
}

function vehicle(
  id: string,
  name: string,
  usage: string,
  km: number,
  model: ModelKey,
  paint: string,
  chemistry: PredictionInput['chemistry'],
  pack: number,
  cycles: number,
  ageDays: number,
  tempC: number,
  dodPct: number,
  fastRatio: number,
): Vehicle {
  return {
    id,
    name,
    usage,
    km,
    model,
    paint,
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

export const FLEET: Vehicle[] = [
  vehicle('compacte', 'Compacte commerciale · 2023', 'Commercial itinérant, beaucoup d’autoroute', 90_000, 'compacte', '#2f5fa8', 'NMC', 64, 250, 1000, 14, 55, 0.35),
  vehicle('berline-vtc', 'Berline VTC · 2021', 'Recharge rapide tous les jours', 300_000, 'berline', '#4b5566', 'LFP', 60, 830, 2000, 17, 80, 0.7),
  vehicle('fourgon', 'Fourgon de livraison · 2020', 'Tournées quotidiennes, décharges profondes', 290_000, 'fourgon', '#e3e7ee', 'LFP', 70, 1300, 2100, 20, 90, 0.4),
  vehicle('taxi', 'Taxi · 2021', 'Service de jour, recharge en station', 170_000, 'taxi', '#d9a11e', 'LMO', 40, 700, 1800, 22, 80, 0.5),
  vehicle('suv', 'SUV de service · 2021', 'Technicien d’astreinte, région chaude', 280_000, 'suv', '#3d7a5c', 'NCA', 85, 700, 1900, 30, 80, 0.6),
  vehicle('camion', 'Camion de messagerie · 2020', 'Jour et nuit, recharge rapide', 500_000, 'camion', '#b3262e', 'NMC', 95, 2100, 2200, 32, 95, 0.85),
]

/** Type du véhicule sans l'année, pour les étiquettes de la scène. */
export function shortName(v: Vehicle): string {
  return v.name.split(' · ')[0]
}
