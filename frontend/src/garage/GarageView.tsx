/**
 * Vue voiture : un parking de voitures de démonstration. Un clic sur une voiture
 * affiche l'état de sa batterie (risque de casse, durée de vie restante, SOH).
 * Les prédictions de toutes les voitures viennent d'un seul appel POST /predict/batch,
 * ce qui prépare une future vue « parc automobile ».
 */
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { apiClient } from '../api/client'
import { CAPACITY_BY_CHEMISTRY, type PredictionResponse } from '../api/types'
import { usePrediction } from '../hooks/usePrediction'
import { ApiStatus, SiteNav } from '../components/nav/SiteNav'
import { RiskBadge } from '../components/results/RiskBadge'
import { RulCounter } from '../components/results/RulCounter'
import { SohGauge } from '../components/results/SohGauge'
import { DegradationChart } from '../components/chart/DegradationChart'
import { fmtDec, fmtInt, riskMeta, sohColor } from '../lib/health'
import { FLEET, type Vehicle } from './fleet'
import { GarageScene } from './GarageScene'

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
              {selected ? 'Cliquez dans le vide pour revenir au parking' : 'Cliquez sur une voiture pour voir sa batterie'}
            </span>
            <span className="hidden items-center gap-3 sm:flex">
              <Legend color="#22c55e" label="Saine" />
              <Legend color="#f59e0b" label="Dégradée" />
              <Legend color="#ef4444" label="Fin de vie" />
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
      <p className="mt-2 text-sm text-ink-300">
        Six voitures de démonstration, avec des profils d'usage différents. Choisissez-en une, dans la scène ou dans la liste, pour lire l'état de sa batterie.
      </p>
      <ul className="mt-5 flex flex-col gap-2">
        {FLEET.map((v) => {
          const p = predictions[v.id]
          const soh = p?.soh_pct ?? null
          return (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onSelect(v.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-ink-600/60 bg-ink-800/40 px-3 py-2.5 text-left transition hover:border-accent/50 hover:bg-ink-700/40"
              >
                <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: soh === null ? '#273248' : sohColor(soh) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink-100">{v.name}</span>
                  <span className="block font-mono text-[11px] text-ink-400">
                    {v.id} · {v.input.chemistry} · {v.input.pack_capacity_kwh} kWh
                  </span>
                </span>
                <span className="text-right font-mono text-xs">
                  <span className="block text-ink-100">{p?.rul_cycles != null ? `${fmtInt.format(p.rul_cycles)} cyc.` : loading ? '…' : '—'}</span>
                  <span className="block text-[10px]" style={{ color: riskMeta(p?.failure_risk).color }}>
                    {p ? (p.failure_risk ? riskMeta(p.failure_risk).label : 'risque bientôt') : ''}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 rounded-xl border border-dashed border-ink-600/70 px-3 py-2.5 text-xs text-ink-400">
        Prochaine étape : une vue « parc automobile » qui charge une flotte entière et la trie par risque et durée de vie restante.
      </p>
      <p className="mt-4 text-[11px] leading-relaxed text-ink-400">
        Modèle 3D : «{' '}CarConcept{' '}» © 2024 Darmstadt Graphics Group GmbH, Eric Chadwick (
        <a
          href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink-200"
        >
          source
        </a>
        ), sous licence{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink-200">
          CC BY 4.0
        </a>
        , simplifié et sans logos.
      </p>
    </div>
  )
}

function VehicleDetail({ vehicle, initial, onBack }: { vehicle: Vehicle; initial?: PredictionResponse; onBack: () => void }) {
  const { result: fresh, curve, loading, error } = usePrediction(vehicle.input)
  // La prédiction de la flotte (déjà reçue) s'affiche tout de suite, en attendant la réponse dédiée.
  const result = fresh ?? initial ?? null
  const i = vehicle.input
  const cap = CAPACITY_BY_CHEMISTRY[i.chemistry]
  const rows: [string, string][] = [
    ['Chimie', i.chemistry],
    ['Capacité du pack', `${i.pack_capacity_kwh} kWh (plage ${cap.min}–${cap.max})`],
    ['Cycles de charge', fmtInt.format(i.cycle_count)],
    ['Âge de la batterie', `${fmtInt.format(i.battery_age_days)} j (${fmtDec.format(i.battery_age_days / 365)} ans)`],
    ['Énergie transitée', `${fmtInt.format(i.total_energy_throughput_kwh)} kWh`],
    ['Température ambiante', `${i.avg_ambient_temp_c} °C`],
    ['Profondeur de décharge', `${i.avg_depth_of_discharge_pct} %`],
    ['Part de charge rapide', `${Math.round((i.fast_charge_ratio ?? 0) * 100)} %`],
  ]

  return (
    <div className="flex flex-col gap-5">
      <div>
        <button type="button" onClick={onBack} className="text-xs text-ink-400 transition hover:text-ink-100">
          ← Toutes les voitures
        </button>
        <div className="mt-3 flex items-center gap-3">
          <span className="h-9 w-9 shrink-0 rounded-lg border border-ink-600/70" style={{ background: vehicle.paint }} />
          <div>
            <div className="font-mono text-[11px] text-accent">{vehicle.id}</div>
            <h2 className="text-lg font-semibold leading-tight text-ink-100">{vehicle.name}</h2>
          </div>
        </div>
        <p className="mt-2 text-sm text-ink-300">{vehicle.usage}</p>
      </div>

      {error && <p className="rounded-lg border border-health-bad/40 bg-health-bad/10 px-3 py-2 text-xs text-health-bad">API indisponible : {error}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="glass rounded-2xl px-4 py-3.5 ring-1 ring-accent/20">
          <RiskBadge risk={result ? result.failure_risk : null} loading={loading} />
        </div>
        <div className="glass rounded-2xl px-4 py-3.5 ring-1 ring-accent/20">
          <RulCounter rul={result ? result.rul_cycles : null} pending={!result} />
        </div>
      </div>
      <div className="glass rounded-2xl px-3 py-2">
        <SohGauge soh={result?.soh_pct ?? 100} compact />
      </div>

      <div className="glass relative h-52 rounded-2xl p-3">
        {curve.length === 0 && (
          <span className="absolute inset-0 grid place-items-center text-xs text-ink-400">Projection en cours de calcul…</span>
        )}
        <DegradationChart curve={curve} currentCycle={i.cycle_count} currentSoh={result?.soh_pct ?? 100} />
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-300">Profil envoyé au modèle</h3>
        <dl className="divide-y divide-ink-700/60 rounded-xl border border-ink-700/60 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 px-3 py-1.5">
              <dt className="text-ink-400">{k}</dt>
              <dd className="text-right font-mono text-ink-100">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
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
