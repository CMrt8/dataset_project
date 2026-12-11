import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EOL_SOH_PCT, SOH_MAX, SOH_MIN, type CurvePoint } from '../../api/types'
import { fmtDec, fmtInt, sohColor } from '../../lib/health'

interface DegradationChartProps {
  curve: CurvePoint[]
  currentCycle: number
  currentSoh: number
}

const ACCENT = '#38bdf8'

export function DegradationChart({ curve, currentCycle, currentSoh }: DegradationChartProps) {
  const maxCycle = curve.length ? curve[curve.length - 1].cycle_count : 3000
  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex items-baseline justify-between px-1">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-400">Projection</span>
          <span className="ml-2 text-xs text-ink-300">SOH en fonction des cycles, à usage constant</span>
        </div>
        <span className="font-mono text-[11px] text-ink-400">seuil {EOL_SOH_PCT} %</span>
      </div>
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={curve} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id="soh-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ACCENT} stopOpacity={0.28} />
                <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1a2334" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="cycle_count"
              type="number"
              domain={[0, maxCycle]}
              tickFormatter={(v: number) => fmtInt.format(v)}
              tick={{ fill: '#5b6b86', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: '#273248' }}
              tickLine={false}
              tickCount={6}
            />
            <YAxis
              domain={[SOH_MIN, SOH_MAX]}
              tick={{ fill: '#5b6b86', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              ticks={[60, 70, 80, 90, 100]}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: '#5b6b86', strokeDasharray: '3 3' }}
              content={<CurveTooltip />}
              isAnimationActive={false}
            />
            <ReferenceLine
              y={EOL_SOH_PCT}
              stroke="#ef4444"
              strokeOpacity={0.7}
              strokeDasharray="4 4"
              label={{ value: 'Fin de vie', position: 'insideTopRight', fill: '#ef4444', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            />
            <Area
              type="monotone"
              dataKey="soh_pct"
              stroke={ACCENT}
              strokeWidth={2}
              fill="url(#soh-fill)"
              dot={false}
              activeDot={{ r: 4, fill: ACCENT, stroke: '#05070c', strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <ReferenceDot
              x={currentCycle}
              y={currentSoh}
              r={6}
              fill={sohColor(currentSoh)}
              stroke="#05070c"
              strokeWidth={2}

            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function CurveTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload: CurvePoint }> }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="glass rounded-lg px-3 py-2 text-xs">
      <div className="font-mono text-ink-300">{fmtInt.format(p.cycle_count)} cycles</div>
      <div className="mt-0.5 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full" style={{ background: sohColor(p.soh_pct) }} />
        <span className="font-mono font-semibold text-ink-100">{fmtDec.format(p.soh_pct)} %</span>
        <span className="text-ink-400">SOH</span>
      </div>
    </div>
  )
}
