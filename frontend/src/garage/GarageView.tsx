/**
 * Vue voiture : un parking de six véhicules professionnels. Le parking sert à comparer
 * (place colorée selon le risque de casse, cycles de charge restants) ; le panneau sert à lire
 * le véhicule choisi, avec les mêmes lectures que l'écran de gauche du cockpit, date de
 * remplacement comprise (POST /predict/replacement, à partir du kilométrage du véhicule).
 * Les prédictions de toute la flotte viennent d'un seul appel POST /predict/batch.
 */
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { apiClient } from '../api/client'
import { CAPACITY_BY_CHEMISTRY, EOL_SOH_PCT, type PredictionResponse } from '../api/types'
import { usePrediction } from '../hooks/usePrediction'
import { ApiStatus, SiteNav } from '../components/nav/SiteNav'
import { SohGauge } from '../components/results/SohGauge'
import { ArgusPriceCard } from '../components/results/ArgusPriceCard'
import { DegradationChart } from '../components/chart/DegradationChart'
import { fmtKm } from '../cockpit/cars'
import { HEALTH_COLORS, fmtDec, fmtInt, replacementView, riskMeta } from '../lib/health'
import { FLEET, type Vehicle } from './fleet'
import { GarageScene } from './GarageScene'

const RUL_INFO = `Nombre de cycles de charge avant que la santé de la batterie passe sous ${EOL_SOH_PCT} %.`

function useFleetPredictions(fleet: Vehicle[]) {
  const [predictions, setPredictions] = useState<Record<string, PredictionResponse>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    apiClient
      .predictBatch(fleet.map((v) => v.input))
      .then((res) => {
        if (cancelled) return
        setPredictions(Object.fromEntries(fleet.map((v, i) => [v.id, res[i]])))
        setError(null)
      })
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [fleet])

  return { predictions, error, loading }
}

export default function GarageView() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { predictions, error, loading } = useFleetPredictions(FLEET)
  const selected = useMemo(() => FLEET.find((v) => v.id === selectedId) ?? null, [selectedId])

  return (
    <div className="flex min-h-full flex-col bg-ink-950 lg:h-screen lg:overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700/60 bg-ink-900/60 px-4 py-3 backdrop-blur-xl lg:px-6">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">D.A.T.A.S.E.T.</div>
          <h1 className="text-base font-semibold leading-tight text-ink-100 sm:text-lg">Vue voiture</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ApiStatus mode={apiClient.mode} error={error} loading={loading} />
          <SiteNav current="voitures" />
        </div>
      </header>

      <main className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="relative h-[52vh] min-h-[340px] lg:h-auto lg:min-h-0">
          <div className="absolute inset-0">
            <GarageScene fleet={FLEET} predictions={predictions} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-300 lg:bottom-4 lg:left-5">
            <span className="rounded-full bg-ink-900/70 px-2.5 py-1 backdrop-blur">
              {selected ? 'Cliquez dans le vide pour revenir au parking' : 'Cliquez sur un véhicule pour lire sa batterie'}
            </span>
            <span className="flex items-center gap-2">
              <Legend color={HEALTH_COLORS.good} label="Pas de risque" />
              <Legend color={HEALTH_COLORS.bad} label="À risque" />
            </span>
          </div>
        </section>

        <aside className="scroll-thin border-t border-ink-700/60 bg-ink-900/70 px-5 py-6 backdrop-blur-xl lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div key={selected.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.25 }}>
                <VehicleDetail vehicle={selected} initial={predictions[selected.id]} onBack={() => setSelectedId(null)} />
              </motion.div>
            ) : (
              <motion.div key="fleet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <FleetList predictions={predictions} loading={loading} onSelect={setSelectedId} />
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </main>
    </div>
  )
}

function FleetList({ predictions, loading, onSelect }: { predictions: Record<string, PredictionResponse>; loading: boolean; onSelect: (id: string) => void }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-300">Le parking</h2>
      <p className="mt-2 text-sm text-ink-300">Six modèles du marché, six usages. Choisissez-en un, dans la scène ou dans la liste.</p>
      <ul className="mt-5 flex flex-col gap-2">
        {FLEET.map((v) => {
          const p = predictions[v.id]
          const risk = riskMeta(p?.failure_risk)
          return (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onSelect(v.id)}
                className="flex w-full items-stretch gap-3 rounded-xl border border-ink-600/60 bg-ink-800/40 px-3 py-2.5 text-left transition hover:border-accent/50 hover:bg-ink-700/40"
              >
                <span className="w-1.5 shrink-0 rounded-full" style={{ background: p?.failure_risk ? risk.color : '#273248' }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink-100">{v.name}</span>
                  <span className="block truncate text-xs text-ink-300">
                    {fmtKm(v)} · {v.usage}
                  </span>
                  {p && (
                    <span
                      className="mt-1.5 inline-block rounded-full border px-2 py-px text-[11px] font-semibold"
                      style={{ color: risk.color, borderColor: `${risk.color}66` }}
                    >
                      {risk.label}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-mono text-base font-semibold tabular-nums text-ink-100">
                    {p?.rul_cycles != null ? fmtInt.format(p.rul_cycles) : loading ? '…' : '—'}
                  </span>
                  <span className="block text-[11px] text-ink-300">cycles de charge</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 text-[11px] leading-relaxed text-ink-400">
        Usages illustratifs ; chimie et capacité nominales du modèle. Prix batterie : export ARGUS du 9/12/2026. Modèles 3D : «{' '}Car Kit{' '}» de{' '}
        <a href="https://kenney.nl/assets/car-kit" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink-200">
          Kenney
        </a>
        , licence CC0, repeints aux couleurs du site.
      </p>
    </div>
  )
}

function VehicleDetail({ vehicle, initial, onBack }: { vehicle: Vehicle; initial?: PredictionResponse; onBack: () => void }) {
  const { result: fresh, replacement, curve, loading, error } = usePrediction(vehicle.input, vehicle.km)
  const rep = replacementView(replacement)
  // La prédiction de la flotte (déjà reçue) s'affiche tout de suite, en attendant la réponse dédiée.
  const result = fresh ?? initial ?? null
  const [info, setInfo] = useState(false)
  const i = vehicle.input
  const cap = CAPACITY_BY_CHEMISTRY[i.chemistry]
  const risk = riskMeta(result?.failure_risk)
  const soh = result?.soh_pct ?? null
  const rows: [string, string][] = [
    ['Chimie', i.chemistry],
    ['Capacité du pack', `${i.pack_capacity_kwh} kWh (plage ${cap.min}–${cap.max})`],
    ['Cycles de charge effectués', fmtInt.format(i.cycle_count)],
    ['Âge de la batterie', `${fmtDec.format(i.battery_age_days / 365)} ans`],
    ['Énergie transitée', `${fmtInt.format(i.total_energy_throughput_kwh)} kWh`],
    ['Température ambiante', `${i.avg_ambient_temp_c} °C`],
    ['Profondeur de décharge', `${i.avg_depth_of_discharge_pct} %`],
    ['Part de charge rapide', `${Math.round((i.fast_charge_ratio ?? 0) * 100)} %`],
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="mb-2">
        <button type="button" onClick={onBack} className="text-xs text-ink-300 transition hover:text-ink-100">
          ← Tous les véhicules
        </button>
        <h2 className="mt-3 text-xl font-semibold leading-tight text-ink-100">{vehicle.name}</h2>
        <p className="mt-1 text-sm text-ink-300">
          {fmtKm(vehicle)} · {vehicle.usage}
        </p>
      </div>

      {error && <p className="rounded-lg border border-health-bad/40 bg-health-bad/10 px-3 py-2 text-xs text-health-bad">API indisponible : {error}</p>}

      <section className="glass rounded-2xl px-4 py-3.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Risque de casse</h3>
        <div
          className={`mt-2 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${result?.failure_risk ? '' : 'border-dashed'}`}
          style={{ color: risk.color, borderColor: `${risk.color}80`, background: `${risk.color}1a` }}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${loading && !result ? 'animate-pulse' : ''}`} style={{ background: risk.color }} aria-hidden />
          {risk.label}
        </div>
        <p className="mt-2 text-xs text-ink-300">{risk.hint}</p>
      </section>

      <section className={`glass relative rounded-2xl px-4 py-3.5 ${info ? 'z-10' : ''}`}>
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Durée de vie restante</h3>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-4xl font-semibold tabular-nums leading-none text-ink-100">
            {result?.rul_cycles != null ? fmtInt.format(result.rul_cycles) : '…'}
          </span>
          <span className="text-base text-ink-100">cycles de charge</span>
          <button
            type="button"
            aria-label="Que mesure ce chiffre ?"
            aria-expanded={info}
            onClick={() => setInfo((v) => !v)}
            onBlur={() => setInfo(false)}
            className="grid h-5 w-5 place-items-center self-center rounded-full border-[1.5px] border-accent font-mono text-xs font-semibold text-accent transition hover:bg-accent/15"
          >
            i
          </button>
        </div>
        {info && (
          <div role="tooltip" className="absolute left-4 right-4 top-full z-10 -mt-2 rounded-xl border border-ink-600 bg-ink-800 p-3 text-xs text-ink-100 shadow-xl">
            {RUL_INFO}
          </div>
        )}
      </section>

      <section className="glass rounded-2xl px-4 py-3.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Remplacement estimé</h3>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-2xl font-semibold leading-none" style={{ color: rep.color }}>
            {rep.headline}
          </span>
          <span className="text-sm text-ink-300">{rep.detail}</span>
        </div>
        {replacement?.warning && <p className="mt-2 text-xs text-ink-400">{replacement.warning}</p>}
        <p className="mt-2 text-xs text-ink-400">
          Mois où la santé passerait sous {EOL_SOH_PCT} % si l'usage reste le même, d'après la perte moyenne de sa chimie.
        </p>
      </section>

      <ArgusPriceCard group={vehicle.argus} />

      <section className="glass rounded-2xl px-3 py-2">
        <SohGauge
          soh={soh ?? 100}
          compact
          title="Santé de la batterie"
          note={soh === null ? 'Calcul en cours…' : soh < EOL_SOH_PCT ? `Sous le seuil de ${EOL_SOH_PCT} %.` : `Au-dessus du seuil de ${EOL_SOH_PCT} %.`}
        />
      </section>

      <section className="glass relative h-52 rounded-2xl p-3">
        {curve.length === 0 && (
          <span className="absolute inset-0 grid place-items-center text-xs text-ink-400">Projection en cours de calcul…</span>
        )}
        <DegradationChart curve={curve} currentCycle={i.cycle_count} currentSoh={soh ?? 100} />
      </section>

      <details className="rounded-xl border border-ink-700/60 text-sm">
        <summary className="cursor-pointer px-3 py-2.5 text-ink-100 transition hover:text-accent">Profil de la batterie</summary>
        <dl className="divide-y divide-ink-700/60 border-t border-ink-700/60">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 px-3 py-1.5">
              <dt className="text-ink-300">{k}</dt>
              <dd className="text-right font-mono text-ink-100">{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-900/60 px-2 py-0.5 backdrop-blur">
      <span className="h-2 w-2 rounded-sm" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
      {label}
    </span>
  )
}
