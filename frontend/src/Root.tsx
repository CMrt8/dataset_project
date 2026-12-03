import { lazy, Suspense, useEffect, useState } from 'react'
import { routeFromHash, type Route } from './components/nav/SiteNav'

// Chaque page est chargée à la demande : la page explicative n'embarque pas three.js.
const CockpitView = lazy(() => import('./cockpit/CockpitView').then((m) => ({ default: m.CockpitView })))
const PackView = lazy(() => import('./App'))
const GarageView = lazy(() => import('./garage/GarageView'))
const AboutPage = lazy(() => import('./about/AboutPage'))

/**
 * Aiguillage par ancre : #cockpit (accueil), #voitures, #pack, #apropos.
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
    <Suspense fallback={<Loading />}>
      {route === 'cockpit' && <CockpitView />}
      {route === 'pack' && <PackView />}
      {route === 'voitures' && <GarageView />}
      {route === 'apropos' && <AboutPage />}
    </Suspense>
  )
}

function Loading() {
  return (
    <div className="grid h-screen place-items-center bg-ink-950">
      <div className="font-mono text-[11px] tracking-[0.35em] text-ink-400">CHARGEMENT…</div>
    </div>
  )
}
