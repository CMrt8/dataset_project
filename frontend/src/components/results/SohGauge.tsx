import { motion } from 'framer-motion'
import { EOL_SOH_PCT, SOH_MAX, SOH_MIN } from '../../api/types'
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber'
import { fmtDec, sohColor } from '../../lib/health'

const R = 44
const CIRC = 2 * Math.PI * R
const SWEEP = 0.75 // 270°

/** Jauge SOH. `compact` : version réduite, le SOH n'est qu'un indicateur dans le MVP. */
export function SohGauge({
  soh,
  compact = false,
  title,
  note,
}: {
  soh: number
  compact?: boolean
  /** Remplace l'intitulé « SOH / État de santé » par un seul titre en clair. */
  title?: string
  /** Remplace la ligne d'aide sous le titre. */
  note?: string
}) {
  const animated = useAnimatedNumber(soh)
  const frac = Math.max(0, Math.min(1, (animated - SOH_MIN) / (SOH_MAX - SOH_MIN)))
  const color = sohColor(animated)
  const eolFrac = (EOL_SOH_PCT - SOH_MIN) / (SOH_MAX - SOH_MIN)

  return (
    <div className="flex items-center gap-4">
      <div className={`relative shrink-0 ${compact ? 'h-20 w-20' : 'h-28 w-28'}`}>
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-[135deg]">
          <circle cx="55" cy="55" r={R} fill="none" stroke="#1a2334" strokeWidth="9" strokeDasharray={`${CIRC * SWEEP} ${CIRC}`} strokeLinecap="round" />
          {/* Repère fin de vie (80 %) */}
          <circle
            cx="55"
            cy="55"
            r={R}
            fill="none"
            stroke="#ef4444"
            strokeOpacity={0.55}
            strokeWidth="9"
            strokeDasharray={`1.5 ${CIRC}`}
            strokeDashoffset={-CIRC * SWEEP * eolFrac}
          />
          <motion.circle
            cx="55"
            cy="55"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${CIRC * SWEEP * frac} ${CIRC}`}
            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-mono font-semibold tabular-nums leading-none text-ink-100 ${compact ? 'text-lg' : 'text-2xl'}`}>
            {fmtDec.format(animated)}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-widest text-ink-400">%</span>
        </div>
      </div>
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">{title ?? 'SOH'}</div>
        {!title && <div className="mt-0.5 text-sm font-medium text-ink-100">État de santé</div>}
        <div className="mt-1 text-xs text-ink-300">
          {note ?? `${compact ? 'Indicateur' : 'Fin de vie sous'} ${compact ? `· seuil ${EOL_SOH_PCT} %` : `${EOL_SOH_PCT} %`}`}
        </div>
      </div>
    </div>
  )
}
