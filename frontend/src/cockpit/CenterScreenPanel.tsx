import { CHEMISTRIES, DEFAULT_INPUT, rangeFor, withChemistry, type PredictionInput, type RangeKey } from '../api/types'
import { fmtInt } from '../lib/health'

interface Props {
  input: PredictionInput
  onChange: (next: PredictionInput) => void
}

import { PRESETS } from './textures/centerScreen'

/** Panneau compact affiché sur l'écran central (370 × 230 px). */
export function CenterScreenPanel({ input, onChange }: Props) {
  const set = <K extends keyof PredictionInput>(key: K, value: PredictionInput[K]) => onChange({ ...input, [key]: value })
  const row = (label: string, key: RangeKey, value: number, display: string) => {
    const r = rangeFor(key, input.chemistry)
    const fill = `${((value - r.min) / (r.max - r.min)) * 100}%`
    return (
      <label key={key} className="block">
        <div className="flex items-baseline justify-between text-[10px] leading-none">
          <span className="text-ink-300">{label}</span>
          <span className="font-mono text-ink-100">{display}</span>
        </div>
        <input
          type="range"
          min={r.min}
          max={r.max}
          step={r.step}
          value={value}
          style={{ ['--fill' as string]: fill, height: 3, marginTop: 4 }}
          onChange={(e) => set(key, Number(e.target.value))}
          aria-label={label}
        />
      </label>
    )
  }

  return (
    <div className="flex h-full w-full select-none flex-col gap-2 bg-[#05070b] p-3 text-ink-100" style={{ fontSize: 11 }}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] tracking-[0.3em] text-accent">CAPTEURS BATTERIE</span>
        <div className="flex gap-1">
          {CHEMISTRIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange(withChemistry(input, c))}
              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                input.chemistry === c ? 'bg-accent/25 text-ink-100 ring-1 ring-accent/70' : 'bg-ink-800 text-ink-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        {row('Cycles', 'cycle_count', input.cycle_count, fmtInt.format(input.cycle_count))}
        {row('Âge', 'battery_age_days', input.battery_age_days, `${fmtInt.format(input.battery_age_days)} j`)}
        {row('Énergie', 'total_energy_throughput_kwh', input.total_energy_throughput_kwh, `${fmtInt.format(input.total_energy_throughput_kwh / 1000)} MWh`)}
        {row('Pack', 'pack_capacity_kwh', input.pack_capacity_kwh, `${input.pack_capacity_kwh} kWh`)}
        {row('Température', 'avg_ambient_temp_c', input.avg_ambient_temp_c ?? 22, `${input.avg_ambient_temp_c ?? 22} °C`)}
        {row('Décharge', 'avg_depth_of_discharge_pct', input.avg_depth_of_discharge_pct ?? 65, `${input.avg_depth_of_discharge_pct ?? 65} %`)}
        {row('Charge rapide', 'fast_charge_ratio', input.fast_charge_ratio ?? 0.3, `${Math.round((input.fast_charge_ratio ?? 0.3) * 100)} %`)}
      </div>
      <div className="mt-auto flex items-center gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange({ ...input, ...p.patch })}
            className="rounded-full border border-ink-600/70 px-2 py-0.5 text-[9px] text-ink-200"
          >
            {p.label}
          </button>
        ))}
        <button type="button" onClick={() => onChange(DEFAULT_INPUT)} className="ml-auto text-[9px] text-ink-400">
          Reset
        </button>
      </div>
    </div>
  )
}
