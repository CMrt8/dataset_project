import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DEFAULT_INPUT, type PredictionInput } from '../api/types'
import { usePrediction } from '../hooks/usePrediction'
import { CockpitScene } from './scene/CockpitScene'
import type { Phase, Runtime } from './runtime'
import { CenterScreenPanel } from './CenterScreenPanel'
import { fmtDec, fmtInt, riskMeta } from '../lib/health'
import { hellness } from './world'
import { ApiStatus, SiteNav } from '../components/nav/SiteNav'

export function CockpitView() {
  const [input, setInput] = useState<PredictionInput>(DEFAULT_INPUT)
  const [phase, setPhase] = useState<Phase>('parked')
  const [drawer, setDrawer] = useState(false)
  const { result, curve, mode, error } = usePrediction(input)
  const hellOverlay = useRef<HTMLDivElement>(null)

  const runtime = useRef<Runtime>({
    phase: 'parked',
    startedAt: 0,
    power: 0,
    speed: 0,
    prediction: null,
    chemistry: input.chemistry,
    packKwh: input.pack_capacity_kwh,
    tempC: input.avg_ambient_temp_c ?? 22,
    ledColor: '#000000',
    world: 0,
    curve: [],
    lookLocked: false,
  })

  useEffect(() => {
    runtime.current.prediction = result
    runtime.current.curve = curve
    runtime.current.chemistry = input.chemistry
    runtime.current.packKwh = input.pack_capacity_kwh
    runtime.current.tempC = input.avg_ambient_temp_c ?? 22
  }, [result, curve, input])

  // Halo rouge pulsant sur les bords de l'écran quand on entre en enfer.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = hellOverlay.current
      if (el) {
        const h = hellness(runtime.current.world)
        const t = performance.now() / 1000
        el.style.opacity = String(h * (0.7 + 0.3 * Math.sin(t * 3)))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const start = () => {
    runtime.current.phase = 'starting'
    // Le Driver lit l'horloge de la scène et fixe startedAt au premier frame.
    runtime.current.startedAt = -1
    setPhase('starting')
    setTimeout(() => setPhase('driving'), 2000)
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <CockpitScene runtime={runtime} input={input} onChange={setInput} mode={mode} />
      </div>
      <div
        ref={hellOverlay}
        className="pointer-events-none absolute inset-0"
        style={{ opacity: 0, boxShadow: 'inset 0 0 180px 40px rgba(220,30,10,0.55)' }}
      >
      </div>

      {/* Barre haute */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 lg:px-8 lg:py-4">
        <div className="hidden font-mono text-[11px] tracking-[0.35em] text-ink-300 md:block">D.A.T.A.S.E.T. · EV BATTERY HEALTH</div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <span className="hidden sm:inline-flex">
            <ApiStatus mode={mode} error={error} />
          </span>
          <SiteNav current="cockpit" />
        </div>
      </div>

      {/* Landing : cabine éteinte, à l'arrêt */}
      <AnimatePresence>
        {phase === 'parked' && (
          <motion.div
            key="landing"
            className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-r from-black/75 via-black/35 to-transparent px-6 pb-16 lg:px-14 lg:pb-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20, transition: { duration: 0.6 } }}
            transition={{ duration: 1.2, delay: 0.3 }}
          >
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] tracking-[0.4em] text-accent">PRENEZ PLACE</div>
              <h1 className="mt-3 text-5xl font-bold leading-[0.95] tracking-tight text-ink-100 lg:text-7xl">
                Lisez votre batterie
                <br />
                <span className="text-ink-300">depuis le siège conducteur.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base text-ink-300 lg:text-lg">
                Risque de casse et durée de vie restante, projetés sur le pare-brise, avec l'état de santé en indicateur. Réglez vos capteurs sur l'écran central, le modèle répond en direct.
              </p>
              <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={start}
                  className="group inline-flex items-center gap-3 rounded-full border border-accent/60 bg-accent/15 px-6 py-3 text-sm font-semibold text-ink-100 shadow-[0_0_40px_rgba(56,189,248,0.25)] transition hover:bg-accent/25"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-ink-950 transition group-hover:scale-110">⏻</span>
                  Démarrer
                </button>
                <a href="#voitures" className="rounded-full border border-ink-600/70 px-5 py-3 text-sm text-ink-200 transition hover:border-ink-400">
                  Choisir une voiture
                </a>
                <a href="#projet" className="rounded-full px-4 py-3 text-sm text-ink-300 underline-offset-4 transition hover:text-ink-100 hover:underline">
                  Découvrir le projet
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Après démarrage : résumé discret + accès aux capteurs sur petit écran */}
      {phase !== 'parked' && (
        <motion.div
          className="pointer-events-none absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 lg:bottom-7 lg:left-8 lg:right-8"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.4, duration: 0.8 }}
        >
          <div className="hidden items-center gap-5 rounded-2xl border border-ink-700/60 bg-ink-900/50 px-4 py-2.5 font-mono text-xs text-ink-300 backdrop-blur md:flex">
            <span style={{ color: result ? riskMeta(result.failure_risk).color : undefined }}>
              Risque <b>{result ? riskMeta(result.failure_risk).label.toLowerCase() : '—'}</b>
            </span>
            <span>
              Durée de vie <b className="text-ink-100">{result?.rul_cycles != null ? fmtInt.format(result.rul_cycles) : '—'}</b> cycles
            </span>
            <span className="text-ink-400">
              SOH {result?.soh_pct != null ? fmtDec.format(result.soh_pct) : '—'} %
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawer((d) => !d)}
            className="pointer-events-auto ml-auto rounded-full border border-ink-600/70 bg-ink-900/60 px-4 py-2 text-xs text-ink-200 backdrop-blur lg:hidden"
          >
            {drawer ? 'Fermer' : 'Capteurs'}
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {drawer && (
          <motion.div
            key="drawer"
            className="absolute bottom-16 left-4 right-4 mx-auto h-[230px] max-w-[370px] overflow-hidden rounded-2xl border border-ink-600/60 shadow-2xl lg:hidden"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <CenterScreenPanel input={input} onChange={setInput} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
