import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../api/client'
import { type CurvePoint, type PredictionInput, type PredictionResponse } from '../api/types'
import { projectAlongUsage } from '../lib/trajectory'

// En mode API, chaque point de courbe coûte une prédiction côté serveur (~0,15 s au 3/12) :
// 24 points suffisent à une courbe lisse et divisent l'attente par deux.
const CURVE_POINTS = apiClient.mode === 'api' ? 24 : 48

/**
 * Construit les entrées de la courbe projetée : on fait varier les cycles
 * de 0 à `maxCycles` en gardant la même trajectoire d'usage (âge et énergie
 * transitée proportionnels aux cycles), de façon à passer exactement par le
 * point courant.
 */
export function buildCurveInputs(input: PredictionInput): PredictionInput[] {
  const maxCycles = Math.max(3000, Math.ceil((input.cycle_count * 1.35) / 100) * 100)
  const cycles = new Set<number>()
  for (let i = 0; i <= CURVE_POINTS; i++) cycles.add(Math.round((maxCycles * i) / CURVE_POINTS))
  cycles.add(input.cycle_count)

  return [...cycles].sort((x, y) => x - y).map((c) => projectAlongUsage(input, c))
}

export interface PredictionState {
  result: PredictionResponse | null
  curve: CurvePoint[]
  loading: boolean
  error: string | null
  mode: 'mock' | 'api'
}

export function usePrediction(input: PredictionInput): PredictionState {
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [curve, setCurve] = useState<CurvePoint[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Clé stable : évite de relancer si l'objet change sans changement de valeur.
  const key = useMemo(() => JSON.stringify(input), [input])

  useEffect(() => {
    let cancelled = false
    const parsed = JSON.parse(key) as PredictionInput
    const delay = apiClient.mode === 'mock' ? 0 : 180

    const timer = setTimeout(async () => {
      setLoading(true)
      const curveInputs = buildCurveInputs(parsed)
      // La valeur courante s'affiche dès que /predict répond ; la courbe (/predict/batch,
      // plus lente) arrive ensuite, sans bloquer les chiffres.
      const curvePromise = apiClient.predictBatch(curveInputs)
      curvePromise.catch(() => {}) // erreur traitée plus bas
      try {
        const res = await apiClient.predict(parsed)
        if (cancelled) return
        setResult(res)
        setError(null)
        setLoading(false)
        const batch = await curvePromise
        if (cancelled) return
        // Points sans SOH (modèle indisponible) retirés : la courbe reste tracée sans trou.
        setCurve(
          curveInputs.flatMap((ci, i) => {
            const soh = batch[i]?.soh_pct
            return typeof soh === 'number' ? [{ cycle_count: ci.cycle_count, soh_pct: soh }] : []
          }),
        )
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, delay)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key])

  return { result, curve, loading, error, mode: apiClient.mode }
}
