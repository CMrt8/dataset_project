/**
 * Flotte de la vue voiture : six modèles du marché tirés au hasard (9/12) parmi ceux qui ont un prix
 * ARGUS récent (export V40.16 du 9/12/2026, fichier « ARGUS 3.csv »). Chaque véhicule porte le groupe
 * ARGUS de sa batterie : la carte de prix s'affiche sans saisie.
 *
 * Batterie : chimie et capacité nominales du modèle, à vérifier. Spring, 500e, Corsa-e et Leaf ont un
 * pack sous la plage du dataset (40 à 100 kWh selon la chimie) : leur prédiction est une extrapolation.
 * Usage : profils construits, pas mesurés. Passage des kilomètres aux cycles : énergie = kilomètres
 * × consommation (0,15 kWh/km, 0,19 pour le SUV), puis cycles = énergie ÷ (capacité × 0,9).
 */
import type { PredictionInput } from '../api/types'
import { energyFor, type Car } from '../cockpit/cars'

/** Silhouette 3D du véhicule (voir CarModel.tsx). */
export type ModelKey = 'berline' | 'compacte' | 'taxi' | 'suv' | 'fourgon' | 'camion'

export interface Vehicle extends Car {
  model: ModelKey
  /** Couleur de carrosserie. */
  paint: string
  /** Groupe ARGUS confirmé de la batterie (voir api/argus.py) et sa référence OEM. */
  argus: { code: string; oem: string }
}

function vehicle(
  id: string,
  name: string,
  usage: string,
  km: number,
  model: ModelKey,
  paint: string,
  argus: Vehicle['argus'],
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
    argus,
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

/** Cycles déduits des kilomètres : km × consommation ÷ (capacité × 0,9). */
const cyclesFor = (km: number, pack: number, kwhPerKm = 0.15) => Math.round((km * kwhPerKm) / (pack * 0.9))

export const FLEET: Vehicle[] = [
  vehicle('corsa-e', 'Opel Corsa-e · 2023', 'Commercial itinérant, beaucoup d’autoroute', 90_000, 'compacte', '#2f5fa8', { code: 'ARG-109', oem: '1689780280' }, 'NMC', 50, cyclesFor(90_000, 50), 1000, 14, 55, 0.35),
  vehicle('model-3', 'Tesla Model 3 · 2021', 'VTC, recharge rapide tous les jours', 300_000, 'berline', '#4b5566', { code: 'ARG-095', oem: '110442300M' }, 'LFP', 55, cyclesFor(300_000, 55), 1900, 17, 80, 0.7),
  vehicle('spring', 'Dacia Spring · 2022', 'Autopartage en ville, décharges profondes', 60_000, 'compacte', '#e3e7ee', { code: 'ARG-002', oem: '295103491R' }, 'NMC', 26.8, cyclesFor(60_000, 26.8), 1400, 16, 85, 0.05),
  vehicle('leaf', 'Nissan Leaf II · 2019', 'Taxi, service de jour, recharge en station', 170_000, 'taxi', '#d9a11e', { code: 'ARG-099', oem: '295B05SH0A' }, 'NMC', 40, cyclesFor(170_000, 40), 2200, 22, 80, 0.5),
  vehicle('id4', 'Volkswagen ID.4 · 2023', 'Technicien d’astreinte, région chaude', 120_000, 'suv', '#3d7a5c', { code: 'ARG-098', oem: '0Z1915910AL' }, 'NMC', 77, cyclesFor(120_000, 77, 0.19), 1100, 30, 80, 0.6),
  vehicle('500e', 'Fiat 500e · 2024', 'Aide à domicile, petits trajets urbains', 40_000, 'compacte', '#b3262e', { code: 'ARG-108', oem: '46353861' }, 'NMC', 42, cyclesFor(40_000, 42), 700, 15, 60, 0.1),
]

/** Type du véhicule sans l'année, pour les étiquettes de la scène. */
export function shortName(v: Vehicle): string {
  return v.name.split(' · ')[0]
}
