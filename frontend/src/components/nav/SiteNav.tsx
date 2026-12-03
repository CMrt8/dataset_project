/** Navigation entre les pages du site (routage par ancre, voir Root.tsx). */
export type Route = 'cockpit' | 'voitures' | 'pack' | 'apropos'

export const ROUTES: { id: Route; label: string; short: string }[] = [
  { id: 'cockpit', label: 'Cockpit', short: 'Cockpit' },
  { id: 'voitures', label: 'Vue voiture', short: 'Voitures' },
  { id: 'pack', label: 'Pack 3D', short: 'Pack' },
  { id: 'apropos', label: 'Comment ça marche', short: 'Infos' },
]

export function routeFromHash(hash: string): Route {
  const id = hash.replace(/^#/, '')
  return ROUTES.some((r) => r.id === id) ? (id as Route) : 'cockpit'
}

export function SiteNav({ current, className = '' }: { current: Route; className?: string }) {
  return (
    <nav aria-label="Pages du site" className={`flex items-center gap-1 rounded-full border border-ink-600/70 bg-ink-900/60 p-1 backdrop-blur ${className}`}>
      {ROUTES.map((r) => {
        const active = r.id === current
        return (
          <a
            key={r.id}
            href={`#${r.id}`}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition sm:px-3 ${
              active ? 'bg-accent/20 text-ink-100 ring-1 ring-accent/50' : 'text-ink-300 hover:bg-ink-700/60 hover:text-ink-100'
            }`}
          >
            <span className="sm:hidden">{r.short}</span>
            <span className="hidden sm:inline">{r.label}</span>
          </a>
        )
      })}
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
