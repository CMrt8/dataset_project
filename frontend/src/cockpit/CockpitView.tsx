import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { PredictionInput } from '../api/types'
import { usePrediction } from '../hooks/usePrediction'
import { CockpitScene } from './scene/CockpitScene'
import type { Phase, Runtime } from './runtime'
import { CenterScreenPanel } from './CenterScreenPanel'
import { fmtDec, fmtInt, replacementView, riskMeta } from '../lib/health'
import { hellness } from './world'
import { ApiStatus, SiteNav } from '../components/nav/SiteNav'
import { CARS, fmtKm, isModified } from './cars'
import type { Tab } from './textures/centerScreen'

const RUL_INFO = 'Nombre de cycles de charge avant que la santé de la batterie passe sous 80 %.'

export function CockpitView() {
  const [car, setCar] = useState(0)
  const [input, setInput] = useState<PredictionInput>(CARS[0].input)
  const [phase, setPhase] = useState<Phase>('parked')
  /** Accueil : vrai quand les fiches de voitures sont ouvertes. */
  const [picking, setPicking] = useState(false)
  /** Petits écrans : onglet ouvert dans le tiroir (null = fermé). */
  const [drawer, setDrawer] = useState<Tab | null>(null)
  /** Le conducteur est penché vers l'écran de droite. */
  const [focus, setFocus] = useState(false)
  const [rulInfo, setRulInfo] = useState(false)
  /** Rappel « cliquez sur l'écran de droite », montré quelques secondes après le démarrage. */
  const [hint, setHint] = useState(false)
  const selected = CARS[car]
  const { result, replacement, mode, error } = usePrediction(input, selected.km)
  const hellOverlay = useRef<HTMLDivElement>(null)

  const carLabel = `${selected.name} · ${fmtKm(selected)}${isModified(selected, input) ? ' · réglages modifiés' : ''}`

  const runtime = useRef<Runtime>({
    phase: 'parked',
    startedAt: 0,
    power: 0,
    speed: 0,
    prediction: null,
    replacement: null,
    ledColor: '#000000',
    world: 0,
    lookLocked: false,
    carLabel,
    info: false,
    focus: false,
    mode,
  })

  useEffect(() => {
    runtime.current.prediction = result
    runtime.current.replacement = replacement
    runtime.current.carLabel = carLabel
    runtime.current.focus = focus
    runtime.current.mode = mode
  }, [result, replacement, carLabel, focus, mode])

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

  // Échap : on se redresse (regard sur la route) et on referme le tiroir.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setFocus(false)
      setDrawer(null)
      setRulInfo(false)
      runtime.current.info = false
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Le rappel disparaît dès le premier clic sur l'écran, ou de lui-même.
  useEffect(() => {
    if (phase !== 'driving') return
    const show = setTimeout(() => setHint(true), 1500)
    const hide = setTimeout(() => setHint(false), 9500)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [phase])

  const pickCar = (index: number) => {
    setCar(index)
    setInput(CARS[index].input)
  }

  const start = () => {
    setPicking(false)
    runtime.current.phase = 'starting'
    // Le Driver lit l'horloge de la scène et fixe startedAt au premier frame.
    runtime.current.startedAt = -1
    setPhase('starting')
    setTimeout(() => setPhase('driving'), 2000)
  }

  const risk = riskMeta(result?.failure_risk)
  const rep = replacementView(replacement)

  return (
    <div className="relative h-screen w-full overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <CockpitScene
          runtime={runtime}
          input={input}
          onChange={setInput}
          car={car}
          onPickCar={pickCar}
          focus={focus}
          onFocus={(f) => {
            setFocus(f)
            if (f) setHint(false)
          }}
        />
      </div>
      <div
        ref={hellOverlay}
        className="pointer-events-none absolute inset-0"
        style={{ opacity: 0, boxShadow: 'inset 0 0 180px 40px rgba(220,30,10,0.55)' }}
      >
      </div>

      {/* Barre haute */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3 lg:px-8 lg:py-4">
        <div className="hidden font-mono text-[11px] tracking-[0.35em] text-ink-300 md:block">D.A.T.A.S.E.T. · EV BATTERY HEALTH</div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <span className="hidden sm:inline-flex">
            <ApiStatus mode={mode} error={error} />
          </span>
          <SiteNav current="cockpit" />
        </div>
      </div>

      {/* Accueil : cabine éteinte, à l'arrêt */}
      <AnimatePresence mode="wait">
        {phase === 'parked' && !picking && (
          <motion.div
            key="landing"
            className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-r from-black/75 via-black/35 to-transparent px-6 pb-16 lg:px-14 lg:pb-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.6 }}
          >
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] tracking-[0.4em] text-accent">PRENEZ PLACE</div>
              <h1 className="mt-3 text-5xl font-bold leading-[0.95] tracking-tight text-ink-100 lg:text-7xl">
                Lisez votre batterie
                <br />
                <span className="text-ink-300">depuis le siège conducteur.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base text-ink-300 lg:text-lg">
                Choisissez une voiture : l'écran de gauche affiche son risque de casse, sa durée de vie restante et sa santé. L'écran de droite change de voiture ou ajuste ses réglages, le modèle répond en direct.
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
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  className="rounded-full border border-ink-600/70 px-5 py-3 text-sm text-ink-200 transition hover:border-ink-400"
                >
                  Choisir une voiture
                </button>
                <a href="#projet" className="rounded-full px-4 py-3 text-sm text-ink-300 underline-offset-4 transition hover:text-ink-100 hover:underline">
                  Découvrir le projet
                </a>
              </div>
              <p className="mt-4 font-mono text-xs text-ink-300">
                Au volant : <span className="text-ink-100">{selected.name} · {fmtKm(selected)}</span>
              </p>
            </div>
          </motion.div>
        )}

        {phase === 'parked' && picking && (
          <motion.div
            key="picker"
            className="absolute inset-0 z-10 overflow-y-auto bg-black/75 px-4 pb-8 pt-24 backdrop-blur-sm lg:px-14"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.3 }}
          >
            <div className="mx-auto max-w-5xl">
              <div className="font-mono text-[11px] tracking-[0.4em] text-accent">PRENEZ PLACE</div>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-ink-100 lg:text-5xl">Quelle voiture voulez-vous essayer ?</h2>
              <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CARS.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={car === i}
                    onClick={() => pickCar(i)}
                    className={`rounded-2xl border p-5 text-left transition ${
                      car === i
                        ? 'border-accent bg-accent/15 shadow-[0_0_40px_rgba(56,189,248,0.18)]'
                        : 'border-ink-700 bg-ink-900/80 hover:border-ink-400'
                    }`}
                  >
                    <span className="block font-mono text-2xl font-semibold text-ink-100">{fmtKm(c)}</span>
                    <span className="mt-3 block text-lg font-semibold text-ink-100">{c.name}</span>
                    <span className="mt-1 block text-sm text-ink-300">{c.usage}</span>
                    <span className="mt-4 block font-mono text-xs text-ink-400">
                      {c.input.chemistry} · {c.input.pack_capacity_kwh} kWh · {fmtInt.format(c.input.cycle_count)} cycles
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={start}
                  className="group inline-flex items-center gap-3 rounded-full border border-accent/60 bg-accent/15 px-6 py-3 text-sm font-semibold text-ink-100 shadow-[0_0_40px_rgba(56,189,248,0.25)] transition hover:bg-accent/25"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-ink-950 transition group-hover:scale-110">⏻</span>
                  Démarrer avec cette voiture
                </button>
                <button type="button" onClick={() => setPicking(false)} className="rounded-full px-4 py-3 text-sm text-ink-300 transition hover:text-ink-100">
                  Retour
                </button>
              </div>
              <p className="mt-5 max-w-2xl text-xs text-ink-400">
                Profils illustratifs : les valeurs sont construites dans les plages du dataset, elles ne viennent pas de voitures réelles.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grand écran, après démarrage : la lecture se fait sur les écrans de la voiture. Ici, seulement l'aide au zoom. */}
      <AnimatePresence>
        {phase === 'driving' && (focus || hint) && (
          <motion.div
            key={focus ? 'focus' : 'hint'}
            className="pointer-events-none absolute bottom-7 left-8 hidden lg:flex"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <span className="rounded-full border border-ink-700/60 bg-ink-900/70 px-4 py-2 text-xs text-ink-200 backdrop-blur">
              {focus ? 'Échap, ou un clic hors de l’écran, pour revenir à la route' : 'Cliquez sur l’écran de droite pour vous en approcher'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Petits écrans : les écrans 3D sont illisibles, la lecture passe par cette fiche (elle ne règle rien). */}
      {phase !== 'parked' && (
        <motion.div
          className="absolute bottom-3 left-3 right-3 z-10 rounded-2xl border border-ink-700/70 bg-ink-900/85 p-3 backdrop-blur lg:hidden"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.2, duration: 0.6 }}
        >
          <div className="truncate text-xs text-ink-300">{carLabel}</div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-sm font-semibold leading-tight" style={{ color: risk.color }}>
                {risk.label}
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-ink-400">risque de casse</div>
            </div>
            <div className="relative">
              <div className="font-mono text-xl font-semibold leading-tight text-ink-100">
                {result?.rul_cycles != null ? fmtInt.format(result.rul_cycles) : '—'}
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-ink-400">
                cycles de charge
                <button
                  type="button"
                  aria-label="Que mesure ce chiffre ?"
                  aria-expanded={rulInfo}
                  onClick={() => setRulInfo((v) => !v)}
                  className="ml-1 inline-grid h-4 w-4 place-items-center rounded-full border border-ink-400 font-serif text-[10px] normal-case italic text-ink-200"
                >
                  i
                </button>
              </div>
              {rulInfo && (
                <div role="tooltip" className="absolute bottom-full left-1/2 mb-2 w-56 -translate-x-1/2 rounded-xl border border-ink-600 bg-ink-800 p-3 text-left text-xs text-ink-100 shadow-xl">
                  {RUL_INFO}
                </div>
              )}
            </div>
            <div>
              <div className="font-mono text-xl font-semibold leading-tight text-ink-100">
                {result?.soh_pct != null ? fmtDec.format(result.soh_pct) : '—'} %
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-wider text-ink-400">de santé</div>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-ink-700/60 pt-2">
            <span className="text-[10px] uppercase tracking-wider text-ink-400">remplacement estimé</span>
            <span className="text-sm font-semibold" style={{ color: rep.color }}>
              {rep.headline}
            </span>
            <span className="w-full text-[11px] leading-snug text-ink-300">{rep.detail}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(['voiture', 'reglages'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setRulInfo(false)
                  setDrawer((d) => (d === t ? null : t))
                }}
                className={`rounded-full border py-2 text-xs font-semibold ${
                  drawer === t ? 'border-accent bg-accent/20 text-ink-100' : 'border-ink-600/70 text-ink-200'
                }`}
              >
                {t === 'voiture' ? 'Voiture' : 'Réglages'}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {drawer && (
          <motion.div
            key="drawer"
            className="absolute bottom-[178px] left-3 right-3 z-10 mx-auto max-w-[520px] overflow-hidden rounded-2xl border border-ink-600/60 shadow-2xl lg:hidden"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.25 }}
          >
            <CenterScreenPanel tab={drawer} onTab={setDrawer} input={input} onChange={setInput} car={car} onPickCar={pickCar} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
