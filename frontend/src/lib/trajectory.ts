import type { PredictionInput } from '../api/types'

/**
 * Projette une entrée à un autre nombre de cycles en conservant la même
 * trajectoire d'usage : l'âge et l'énergie transitée évoluent
 * proportionnellement aux cycles. À `cycle_count` on retrouve exactement
 * l'entrée d'origine. Utilisé par la courbe de projection et par le RUL simulé.
 */
export function projectAlongUsage(input: PredictionInput, cycles: number): PredictionInput {
  const dod = (input.avg_depth_of_discharge_pct ?? 65) / 100
  if (input.cycle_count <= 0) {
    return {
      ...input,
      cycle_count: cycles,
      battery_age_days: cycles * 1.2, // ~0,8 cycle par jour
      total_energy_throughput_kwh: cycles * input.pack_capacity_kwh * dod,
    }
  }
  const ratio = cycles / input.cycle_count
  return {
    ...input,
    cycle_count: cycles,
    battery_age_days: input.battery_age_days * ratio,
    total_energy_throughput_kwh: input.total_energy_throughput_kwh * ratio,
  }
}
