/** Navigation entre les pages du site (routage par ancre, voir Root.tsx). */
import { motion } from 'framer-motion'

export type Route = 'cockpit' | 'voitures' | 'pack' | 'projet'

/** Les trois expériences 3D, regroupées sous « Mise en situation ». */
export const SITUATION_ROUTES: { id: Route; label: string; short: string }[] = [
  { id: 'cockpit', label: 'Cockpit', short: 'Cockpit' },
  { id: 'voitures', label: 'Vue voiture', short: 'Voitures' },
  { id: 'pack', label: 'Pack 3D', short: 'Pack' },
]

export const PROJECT_ROUTE = { id: 'projet' as Route, label: 'Découvrir le projet', short: 'Le projet' }

/** Anciennes ancres encore partagées (liens de la démo) : redirigées vers la page actuelle. */
const ALIASES: Record<string, Route> = { apropos: 'projet' }

export function routeFromHash(hash: string): Route {
  const id = hash.replace(/^#/, '')
  if (id in ALIASES) return ALIASES[id]
  if (id === PROJECT_ROUTE.id || SITUATION_ROUTES.some((r) => r.id === id)) return id as Route
  return 'cockpit'
}

/**
 * Deux zones de couleur distinctes : le groupe « Mise en situation » (bleu, les démos 3D)
 * et « Découvrir le projet » (ambre, la page qui explique le dataset et les modèles).
 */
export function SiteNav({ current, className = '' }: { current: Route; className?: string }) {
  const inSituation = current !== 'projet'
  const projectActive = current === 'projet'
  return (
    <nav aria-label="Pages du site" className={`flex items-center gap-1.5 ${className}`}>
      <div
        role="group"
        aria-label="Mise en situation"
        className={`flex items-center gap-0.5 rounded-full border bg-ink-900/60 p-1 backdrop-blur transition-colors ${
          inSituation ? 'border-accent/45' : 'border-accent/20'
        }`}
      >
        <span className="hidden pl-2.5 pr-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-accent/80 lg:inline">
          Mise en situation
        </span>
        {SITUATION_ROUTES.map((r) => {
          const active = r.id === current
          return (
            <a
              key={r.id}
              href={`#${r.id}`}
              aria-current={active ? 'page' : undefined}
              className={`nav-pill relative whitespace-nowrap rounded-full px-2.5 py-1 text-xs sm:px-3 ${
                active ? 'text-ink-100' : 'text-ink-300 hover:bg-accent/10 hover:text-ink-100'
              }`}
            >
              {/* Pastille active partagée : elle glisse d'un onglet à l'autre (instantané si mouvements réduits). */}
              {active && (
                <motion.span
                  layoutId="situation-active"
                  className="absolute inset-0 rounded-full bg-accent/20 ring-1 ring-accent/55"
                  transition={{ type: 'spring', bounce: 0, visualDuration: 0.3 }}
                />
              )}
              <span className="relative sm:hidden">{r.short}</span>
              <span className="relative hidden sm:inline">{r.label}</span>
            </a>
          )
        })}
      </div>
      <a
        href={`#${PROJECT_ROUTE.id}`}
        aria-current={projectActive ? 'page' : undefined}
        className={`nav-pill whitespace-nowrap rounded-full border px-3 py-1.5 text-xs backdrop-blur sm:px-3.5 ${
          projectActive
            ? 'border-discover/70 bg-discover/20 text-ink-100'
            : 'border-discover/40 bg-ink-900/60 text-discover hover:bg-discover/15 hover:text-ink-100'
        }`}
      >
        <span className="sm:hidden">{PROJECT_ROUTE.short}</span>
        <span className="hidden sm:inline">{PROJECT_ROUTE.label}</span>
      </a>
    </nav>
  )
}

/** Pastille « API connectée / Simulation locale », avec alerte si l'API ne répond pas. */
export function ApiStatus({ mode, error, loading = false }: { mode: 'mock' | 'api'; error: string | null; loading?: boolean }) {
  const color = error ? '#ef4444' : mode === 'api' ? '#22c55e' : '#a78bfa'
  const label = error ? 'API indisponible' : mode === 'api' ? 'API connectée' : 'Simulation locale'
  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-ink-600/70 bg-ink-900/60 px-3 py-1 text-xs text-ink-200 backdrop-blur"
      title={error ?? undefined}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${loading ? 'animate-pulse' : ''}`} style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
      {label}
    </span>
  )
}
