import { AnimatePresence, motion } from 'framer-motion'
import type { FailureRisk } from '../../api/types'
import { riskMeta } from '../../lib/health'

const ICON: Record<FailureRisk, string> = { Low: '●', Medium: '▲', High: '■' }

/**
 * Risque de casse. `risk === null` : le modèle n'est pas encore déployé côté API,
 * on affiche un état « bientôt disponible » neutre au lieu d'un faux « faible ».
 */
export function RiskBadge({ risk, loading = false }: { risk: FailureRisk | null; loading?: boolean }) {
  const meta = riskMeta(risk)
  const key = risk ?? 'pending'
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Risque de casse</div>
      <div className="mt-1.5 h-9">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${risk ? '' : 'border-dashed'}`}
            style={{
              borderColor: `${meta.color}66`,
              background: `${meta.color}1a`,
              color: meta.color,
            }}
          >
            {risk ? (
              <>
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full ${risk === 'High' ? 'pulse-ring' : ''}`}
                  style={{ background: meta.color }}
                  aria-hidden
                />
                <span className="text-sm font-semibold">{meta.label}</span>
                <span className="font-mono text-[10px] opacity-70">
                  {ICON[risk]} {risk === 'Low' ? 'no risk' : 'risk'}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden className={`font-mono text-xs ${loading ? 'animate-pulse' : ''}`}>
                  ◷
                </span>
                <span className="text-sm font-semibold">{meta.label}</span>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-1.5 max-w-[16rem] text-xs text-ink-300">{meta.hint}</div>
    </div>
  )
}
