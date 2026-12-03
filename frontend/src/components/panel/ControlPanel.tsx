import { motion } from 'framer-motion'
import {
  CAPACITY_BY_CHEMISTRY,
  CHEMISTRIES,
  DEFAULT_INPUT,
  INPUT_RANGES,
  rangeFor,
  withChemistry,
  type Chemistry,
  type PredictionInput,
} from '../../api/types'
import { fmtInt } from '../../lib/health'
import { Slider } from './Slider'

const CHEMISTRY_META: Record<Chemistry, { name: string; note: string; color: string }> = {
  LFP: { name: 'LFP', note: 'Lithium fer phosphate · très endurante', color: '#22c55e' },
  NMC: { name: 'NMC', note: 'Nickel manganèse cobalt · équilibrée', color: '#38bdf8' },
  NCA: { name: 'NCA', note: 'Nickel cobalt aluminium · stable puis chute', color: '#a78bfa' },
  LMO: { name: 'LMO', note: 'Manganèse · se dégrade vite', color: '#f59e0b' },
}

interface Preset {
  label: string
  patch: Partial<PredictionInput>
}

const PRESETS: Preset[] = [
  { label: 'Neuve', patch: { cycle_count: 40, battery_age_days: 60, total_energy_throughput_kwh: 2_000 } },
  { label: 'Mi-vie', patch: { cycle_count: 900, battery_age_days: 1_000, total_energy_throughput_kwh: 50_000 } },
  { label: 'Usée', patch: { cycle_count: 1_700, battery_age_days: 1_700, total_energy_throughput_kwh: 95_000 } },
  { label: 'Fin de vie', patch: { cycle_count: 2_500, battery_age_days: 2_100, total_energy_throughput_kwh: 150_000, avg_ambient_temp_c: 36, fast_charge_ratio: 0.8 } },
]

interface ControlPanelProps {
  input: PredictionInput
  onChange: (next: PredictionInput) => void
}

export function ControlPanel({ input, onChange }: ControlPanelProps) {
  const set = <K extends keyof PredictionInput>(key: K, value: PredictionInput[K]) =>
    onChange({ ...input, [key]: value })

  return (
    <div className="flex flex-col gap-7">
      <section>
        <SectionTitle index="01" title="Chimie" />
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Chimie">
          {CHEMISTRIES.map((chem) => {
            const meta = CHEMISTRY_META[chem]
            const active = input.chemistry === chem
            return (
              <button
                key={chem}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(withChemistry(input, chem))}
                className={`group relative overflow-hidden rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-accent/60 bg-accent/10'
                    : 'border-ink-600/60 bg-ink-800/40 hover:border-ink-400/60 hover:bg-ink-700/40'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: meta.color, boxShadow: `0 0 10px ${meta.color}` }} />
                  <span className="font-mono text-sm font-semibold tracking-wide text-ink-100">{meta.name}</span>
                </div>
                <div className="mt-1 text-[11px] leading-snug text-ink-300">{meta.note}</div>
                {active && (
                  <motion.span
                    layoutId="chem-glow"
                    className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-accent/50"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section>
        <SectionTitle index="02" title="Usage" />
        <div className="flex flex-col gap-5">
          <Slider
            label="Cycles de charge"
            value={input.cycle_count}
            {...INPUT_RANGES.cycle_count}
            format={fmtInt.format}
            onChange={(v) => set('cycle_count', v)}
          />
          <Slider
            label="Âge de la batterie"
            value={input.battery_age_days}
            {...INPUT_RANGES.battery_age_days}
            unit="j"
            format={(v) => `${fmtInt.format(v)}`}
            onChange={(v) => set('battery_age_days', v)}
          />
          <Slider
            label="Énergie transitée"
            value={input.total_energy_throughput_kwh}
            {...INPUT_RANGES.total_energy_throughput_kwh}
            unit="kWh"
            format={fmtInt.format}
            onChange={(v) => set('total_energy_throughput_kwh', v)}
          />
          <div>
            <Slider
              label="Capacité du pack"
              value={input.pack_capacity_kwh}
              {...rangeFor('pack_capacity_kwh', input.chemistry)}
              unit="kWh"
              onChange={(v) => set('pack_capacity_kwh', v)}
            />
            <p className="mt-1.5 text-[11px] text-ink-400">
              Plage {input.chemistry} du dataset : {CAPACITY_BY_CHEMISTRY[input.chemistry].min}–{CAPACITY_BY_CHEMISTRY[input.chemistry].max} kWh
            </p>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle index="03" title="Conditions" hint="optionnel" />
        <div className="flex flex-col gap-5">
          <Slider
            label="Température ambiante"
            value={input.avg_ambient_temp_c ?? 22}
            {...INPUT_RANGES.avg_ambient_temp_c}
            unit="°C"
            onChange={(v) => set('avg_ambient_temp_c', v)}
          />
          <Slider
            label="Profondeur de décharge"
            value={input.avg_depth_of_discharge_pct ?? 65}
            {...INPUT_RANGES.avg_depth_of_discharge_pct}
            unit="%"
            onChange={(v) => set('avg_depth_of_discharge_pct', v)}
          />
          <Slider
            label="Part de charge rapide"
            value={input.fast_charge_ratio ?? 0.3}
            {...INPUT_RANGES.fast_charge_ratio}
            unit="%"
            format={(v) => String(Math.round(v * 100))}
            onChange={(v) => set('fast_charge_ratio', v)}
          />
        </div>
      </section>

      <section>
        <SectionTitle index="04" title="Scénarios" />
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange({ ...input, ...p.patch })}
              className="rounded-full border border-ink-600/70 bg-ink-800/50 px-3 py-1.5 text-xs font-medium text-ink-200 transition hover:border-accent/60 hover:text-ink-100"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange(DEFAULT_INPUT)}
            className="rounded-full border border-transparent px-3 py-1.5 text-xs font-medium text-ink-400 transition hover:text-ink-200"
          >
            Réinitialiser
          </button>
        </div>
      </section>
    </div>
  )
}

function SectionTitle({ index, title, hint }: { index: string; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="font-mono text-[11px] text-accent">{index}</span>
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-300">{title}</h2>
      {hint && <span className="text-[11px] text-ink-400">· {hint}</span>}
    </div>
  )
}
