interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  format?: (v: number) => string
  onChange: (v: number) => void
}

export function Slider({ label, value, min, max, step, unit, format, onChange }: SliderProps) {
  const fill = `${((value - min) / (max - min)) * 100}%`
  const display = format ? format(value) : String(value)
  return (
    <label className="block">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink-200">{label}</span>
        <span className="font-mono text-[13px] tabular-nums text-ink-100">
          {display}
          {unit && <span className="ml-1 text-ink-400">{unit}</span>}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--fill' as string]: fill }}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
    </label>
  )
}
