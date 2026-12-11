import { useAnimatedNumber } from '../../hooks/useAnimatedNumber'
import { cyclesToDuration, fmtInt } from '../../lib/health'

/** Durée de vie restante (RUL) : cycles avant que le SOH passe sous 80 %. */
export function RulCounter({ rul, pending = false }: { rul: number | null; pending?: boolean }) {
  const animated = useAnimatedNumber(rul ?? 0, 0.9)
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Durée de vie restante</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-mono text-3xl font-semibold tabular-nums leading-none text-ink-100">
          {rul === null ? (pending ? '…' : '—') : fmtInt.format(Math.round(animated))}
        </span>
        <span className="text-xs text-ink-300">cycles</span>
      </div>
      <div className="mt-1.5 text-xs text-ink-300">
        {rul === null ? (pending ? 'Calcul en cours…' : 'Modèle RUL indisponible') : `${cyclesToDuration(rul)} d'usage courant`}
      </div>
    </div>
  )
}
