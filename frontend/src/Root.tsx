import { lazy, Suspense, useEffect, useState } from 'react'
import { MotionConfig, motion } from 'framer-motion'
import { routeFromHash, type Route } from './components/nav/SiteNav'

// Chaque page est chargée à la demande : la page explicative n'embarque pas three.js.
const CockpitView = lazy(() => import('./cockpit/CockpitView').then((m) => ({ default: m.CockpitView })))
const PackView = lazy(() => import('./App'))
const GarageView = lazy(() => import('./garage/GarageView'))
const ProjectPage = lazy(() => import('./about/AboutPage'))

/**
 * Aiguillage par ancre : #cockpit (accueil), #voitures, #pack, #projet
 * (#apropos, l'ancienne ancre, redirige vers #projet).
 * Le routage par ancre évite toute règle de réécriture côté serveur (nginx).
 */
export default function Root() {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash))

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    // reducedMotion="user" : déplacements coupés si le système demande moins d'animations.
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<Loading />}>
        {/* Fondu d'entrée de page (opacité seule, 250 ms) : monté une fois la page chargée. */}
        <motion.div
          key={route}
          className="h-full"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          {route === 'cockpit' && <CockpitView />}
          {route === 'pack' && <PackView />}
          {route === 'voitures' && <GarageView />}
          {route === 'projet' && <ProjectPage />}
        </motion.div>
      </Suspense>
    </MotionConfig>
  )
}

function Loading() {
  return (
    <div className="grid h-screen place-items-center bg-ink-950">
      <div className="font-mono text-[11px] tracking-[0.35em] text-ink-400">CHARGEMENT…</div>
    </div>
  )
}
