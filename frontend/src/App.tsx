import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { DEFAULT_INPUT, type PredictionInput } from './api/types'
import { usePrediction } from './hooks/usePrediction'
import { BatteryScene } from './components/scene/BatteryScene'
import { ControlPanel } from './components/panel/ControlPanel'
import { SohGauge } from './components/results/SohGauge'
import { RulCounter } from './components/results/RulCounter'
import { RiskBadge } from './components/results/RiskBadge'
import { DegradationChart } from './components/chart/DegradationChart'
import { ApiStatus, SiteNav } from './components/nav/SiteNav'

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0 },
}

/** Dashboard du pack 3D : risque de casse et durée de vie restante, SOH en indicateur. */
export default function App() {
  const [input, setInput] = useState<PredictionInput>(DEFAULT_INPUT)
  const [arrived, setArrived] = useState(false)
  const { result, curve, loading, error, mode } = usePrediction(input)
  const onArrived = useCallback(() => setArrived(true), [])

  // Filet de sécurité : si l'onglet est en arrière-plan, les frames 3D sont
  // suspendues et le vol de caméra ne se termine pas ; on affiche quand même.
  useEffect(() => {
    const t = setTimeout(() => setArrived(true), 4500)
    return () => clearTimeout(t)
  }, [])

  const soh = result?.soh_pct ?? 100
  // null = modèle de risque pas encore déployé : état « bientôt disponible ».
  const risk = result ? result.failure_risk : null
  const rul = result ? result.rul_cycles : null

  return (
    <div className="flex min-h-full flex-col bg-ink-950 lg:h-screen lg:overflow-hidden">
      <Header mode={mode} loading={loading} error={error} />

      <main className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Colonne scène + courbe */}
        <div className="flex min-h-0 flex-col">
          <section className="relative h-[62vh] min-h-[420px] lg:h-auto lg:min-h-0 lg:flex-1">
            <div className="absolute inset-0">
              <BatteryScene soh={soh} risk={risk} onArrived={onArrived} />
            </div>

            {/* Résultats */}
            <motion.div
              className="pointer-events-none absolute left-4 right-4 top-4 flex flex-wrap gap-3 lg:left-6 lg:top-6"
              initial="hidden"
              animate={arrived ? 'show' : 'hidden'}
              transition={{ staggerChildren: 0.12, delayChildren: 0.1 }}
            >
              <motion.div variants={fadeUp} className="glass pointer-events-auto rounded-2xl px-5 py-4 ring-1 ring-accent/20">
                <RiskBadge risk={risk} loading={loading || !result} />
              </motion.div>
              <motion.div variants={fadeUp} className="glass pointer-events-auto rounded-2xl px-5 py-4 ring-1 ring-accent/20">
                <RulCounter rul={rul} pending={!result} />
              </motion.div>
              <motion.div variants={fadeUp} className="glass pointer-events-auto rounded-2xl px-3 py-2 opacity-90">
                <SohGauge soh={soh} compact />
              </motion.div>
            </motion.div>

            {/* Légende de la scène */}
            <motion.div
              className="pointer-events-none absolute bottom-4 left-4 hidden items-center gap-4 text-[11px] text-ink-300 lg:flex"
              initial={{ opacity: 0 }}
              animate={{ opacity: arrived ? 1 : 0 }}
              transition={{ delay: 0.6 }}
            >
              <LegendDot color="#22c55e" label="Cellule saine" />
              <LegendDot color="#f59e0b" label="Dégradée" />
              <LegendDot color="#ef4444" label="Fin de vie" />
              <span className="ml-2 font-mono text-ink-400">glisser pour orbiter</span>
            </motion.div>
          </section>

          <motion.section
            className="glass mx-4 mb-4 mt-3 h-56 rounded-2xl p-4 lg:mx-6 lg:mb-6 lg:mt-0 lg:h-60"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: arrived ? 1 : 0, y: arrived ? 0 : 16 }}
            transition={{ delay: 0.35, duration: 0.5 }}
          >
            <DegradationChart curve={curve} currentCycle={input.cycle_count} currentSoh={soh} />
          </motion.section>
        </div>

        {/* Panneau latéral */}
        <motion.aside
          className="scroll-thin border-t border-ink-700/60 bg-ink-900/70 px-5 py-6 backdrop-blur-xl lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:px-6"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.2, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <ControlPanel input={input} onChange={setInput} />
        </motion.aside>
      </main>
    </div>
  )
}

function Header({ mode, loading, error }: { mode: 'mock' | 'api'; loading: boolean; error: string | null }) {
  return (
    <motion.header
      className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700/60 bg-ink-900/60 px-4 py-3 backdrop-blur-xl lg:px-6"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 font-mono text-sm font-bold text-accent">
          ⚡
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">D.A.T.A.S.E.T.</div>
          <h1 className="text-base font-semibold leading-tight text-ink-100 sm:text-lg">Pack batterie 3D</h1>
        </div>
        <p className="ml-2 hidden text-sm text-ink-300 xl:block">Risque de casse · durée de vie restante</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ApiStatus mode={mode} error={error} loading={loading} />
        <SiteNav current="pack" />
      </div>
    </motion.header>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-sm" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
      {label}
    </span>
  )
}
