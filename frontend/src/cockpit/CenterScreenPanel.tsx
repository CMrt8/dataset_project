import { CHEMISTRIES, rangeFor, withChemistry, type PredictionInput } from '../api/types'
import { CARS, fmtKm, isModified, withEnergy } from './cars'
import { SLIDER_ROWS, TABS, sliderValue, type Tab } from './textures/centerScreen'

interface Props {
  tab: Tab
  onTab: (tab: Tab) => void
  input: PredictionInput
  onChange: (next: PredictionInput) => void
  /** Voiture choisie (indice dans CARS). */
  car: number
  onPickCar: (index: number) => void
}

/**
 * Tiroir des petits écrans : les deux onglets de l'écran de droite, en HTML.
 * Comme sur l'écran 3D, aucune prédiction ici — elle se lit sur la fiche du bas.
 */
export function CenterScreenPanel({ tab, onTab, input, onChange, car, onPickCar }: Props) {
  const modified = isModified(CARS[car], input)
  return (
    <div className="flex max-h-[62vh] w-full select-none flex-col bg-[#05070b] text-ink-100">
      <div className="flex items-center gap-2 border-b border-ink-700/70 p-3" role="tablist" aria-label="Écran de droite">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => onTab(t.id)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${
              tab === t.id ? 'border-accent bg-accent/20 text-ink-100' : 'border-ink-600/70 text-ink-300'
            }`}
          >
            {t.label}
          </button>
        ))}
        {tab === 'reglages' && modified && (
          <button type="button" onClick={() => onPickCar(car)} className="ml-auto text-xs text-ink-300 underline underline-offset-4">
            ↺ Valeurs de la voiture
          </button>
        )}
      </div>

      {tab === 'voiture' ? (
        <div className="scroll-thin flex flex-col gap-2 overflow-y-auto p-3">
          {CARS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={car === i}
              onClick={() => onPickCar(i)}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left ${
                car === i ? 'border-accent bg-accent/15' : 'border-ink-700 bg-ink-900'
              }`}
            >
              <span>
                <span className="block text-base font-semibold">{c.name}</span>
                <span className="block text-xs text-ink-300">{c.usage}</span>
              </span>
              <span className="text-right">
                <span className="block whitespace-nowrap font-mono text-base font-semibold">{fmtKm(c)}</span>
                <span className="block whitespace-nowrap font-mono text-[11px] text-ink-400">
                  {c.input.chemistry} · {c.input.pack_capacity_kwh} kWh
                </span>
              </span>
            </button>
          ))}
          <p className="px-1 pt-1 text-[11px] text-ink-400">Profils illustratifs : valeurs construites dans les plages du dataset.</p>
        </div>
      ) : (
        <div className="scroll-thin flex flex-col gap-4 overflow-y-auto p-4">
          <div className="grid grid-cols-4 gap-2">
            {CHEMISTRIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={input.chemistry === c}
                onClick={() => onChange(withEnergy(withChemistry(input, c)))}
                className={`rounded-lg border py-2 font-mono text-sm font-semibold ${
                  input.chemistry === c ? 'border-accent bg-accent/20 text-ink-100' : 'border-ink-700 bg-ink-900 text-ink-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          {SLIDER_ROWS.map((row) => {
            const r = rangeFor(row.key, input.chemistry)
            const value = sliderValue(input, row.key)
            return (
              <label key={row.key} className="block">
                <span className="flex items-baseline justify-between text-sm">
                  <span className="text-ink-200">{row.label}</span>
                  <span className="font-mono text-base font-semibold">
                    {row.value(value)}
                    {row.unit && <span className="ml-1 text-xs font-normal text-ink-400">{row.unit}</span>}
                  </span>
                </span>
                <input
                  type="range"
                  min={r.min}
                  max={r.max}
                  step={r.step}
                  value={value}
                  style={{ ['--fill' as string]: `${((value - r.min) / (r.max - r.min)) * 100}%`, marginTop: 10 }}
                  onChange={(e) => onChange(withEnergy({ ...input, [row.key]: Number(e.target.value) }))}
                />
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}
