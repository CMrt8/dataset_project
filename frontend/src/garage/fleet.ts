/**
 * Voitures de démonstration de la vue voiture. Profils fictifs, construits
 * dans les plages du dataset : capacité dans la plage de la chimie,
 * énergie transitée ≈ cycles × capacité × 0,9 (relation du générateur).
 *
 * Pour une future vue « parc automobile », il suffira de remplacer ce tableau
 * par la flotte réelle (même forme : un profil `PredictionInput` par véhicule).
 */
import type { PredictionInput } from '../api/types'

export type BodyType = 'citadine' | 'berline' | 'suv' | 'utilitaire'

export interface Vehicle {
  id: string
  name: string
  usage: string
  body: BodyType
  /** Couleur de carrosserie. */
  paint: string
  input: PredictionInput
}

const energy = (cycles: number, kwh: number) => Math.round((cycles * kwh * 0.9) / 100) * 100

export const FLEET: Vehicle[] = [
  {
    id: 'VE-01',
    name: 'Citadine urbaine',
    usage: 'Trajets courts en ville, recharge lente à domicile.',
    body: 'citadine',
    paint: '#e8ecf2',
    input: { chemistry: 'LMO', cycle_count: 420, battery_age_days: 600, total_energy_throughput_kwh: energy(420, 50), pack_capacity_kwh: 50, avg_ambient_temp_c: 18, avg_depth_of_discharge_pct: 55, fast_charge_ratio: 0.15 },
  },
  {
    id: 'VE-02',
    name: 'Berline familiale',
    usage: 'Usage mixte, quelques longs trajets par mois.',
    body: 'berline',
    paint: '#2b4c7e',
    input: { chemistry: 'NMC', cycle_count: 900, battery_age_days: 1100, total_energy_throughput_kwh: energy(900, 75), pack_capacity_kwh: 75, avg_ambient_temp_c: 22, avg_depth_of_discharge_pct: 65, fast_charge_ratio: 0.3 },
  },
  {
    id: 'VE-03',
    name: 'SUV grand rouleur',
    usage: 'Autoroute quotidienne, recharge rapide fréquente.',
    body: 'suv',
    paint: '#3a3f47',
    input: { chemistry: 'NCA', cycle_count: 1500, battery_age_days: 1500, total_energy_throughput_kwh: energy(1500, 95), pack_capacity_kwh: 95, avg_ambient_temp_c: 26, avg_depth_of_discharge_pct: 75, fast_charge_ratio: 0.55 },
  },
  {
    id: 'VE-04',
    name: 'Utilitaire de livraison',
    usage: 'Tournées quotidiennes, décharges profondes, recharge de nuit.',
    body: 'utilitaire',
    paint: '#f4f4f0',
    input: { chemistry: 'LFP', cycle_count: 2400, battery_age_days: 1900, total_energy_throughput_kwh: energy(2400, 70), pack_capacity_kwh: 70, avg_ambient_temp_c: 20, avg_depth_of_discharge_pct: 85, fast_charge_ratio: 0.2 },
  },
  {
    id: 'VE-05',
    name: 'Taxi électrique',
    usage: 'Service intensif en climat chaud, charge rapide majoritaire.',
    body: 'berline',
    paint: '#e0b100',
    input: { chemistry: 'NMC', cycle_count: 2100, battery_age_days: 1400, total_energy_throughput_kwh: energy(2100, 82), pack_capacity_kwh: 82, avg_ambient_temp_c: 30, avg_depth_of_discharge_pct: 80, fast_charge_ratio: 0.75 },
  },
  {
    id: 'VE-06',
    name: "Citadine d'occasion",
    usage: 'Cinq ans en climat chaud, rachetée de seconde main.',
    body: 'citadine',
    paint: '#b3262e',
    input: { chemistry: 'LMO', cycle_count: 1300, battery_age_days: 2000, total_energy_throughput_kwh: energy(1300, 45), pack_capacity_kwh: 45, avg_ambient_temp_c: 33, avg_depth_of_discharge_pct: 80, fast_charge_ratio: 0.5 },
  },
]
