import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../api/client'
import { type CurvePoint, type PredictionInput, type PredictionResponse, type ReplacementResponse } from '../api/types'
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
  /** Date de remplacement ; null tant qu'elle n'est pas reçue, ou sans kilométrage connu. */
  replacement: ReplacementResponse | null
  curve: CurvePoint[]
  loading: boolean
  error: string | null
  mode: 'mock' | 'api'
}

/**
 * @param totalKm kilométrage total du véhicule : quand il est connu, la date de remplacement est
 *   demandée en parallèle (POST /predict/replacement) avec `avg_daily_distance_km = km / âge`.
 */
export function usePrediction(input: PredictionInput, totalKm?: number): PredictionState {
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [replacement, setReplacement] = useState<ReplacementResponse | null>(null)
  const [curve, setCurve] = useState<CurvePoint[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Clé stable : évite de relancer si l'objet change sans changement de valeur.
  const key = useMemo(() => JSON.stringify({ ...input, __km: totalKm ?? null }), [input, totalKm])

  useEffect(() => {
    let cancelled = false
    const { __km: km, ...parsed } = JSON.parse(key) as PredictionInput & { __km: number | null }
    const delay = apiClient.mode === 'mock' ? 0 : 180

    const timer = setTimeout(async () => {
      setLoading(true)
      const curveInputs = buildCurveInputs(parsed)
      // La valeur courante s'affiche dès que /predict répond ; la courbe (/predict/batch,
      // plus lente) arrive ensuite, sans bloquer les chiffres.
      const curvePromise = apiClient.predictBatch(curveInputs)
      curvePromise.catch(() => {}) // erreur traitée plus bas
      // Date de remplacement, en parallèle elle aussi : elle n'empêche pas les chiffres de s'afficher.
      setReplacement(null)
      if (km != null) {
        const avgDaily = km / Math.max(parsed.battery_age_days, 1)
        apiClient
          .predictReplacement({ ...parsed, avg_daily_distance_km: Math.round(avgDaily * 10) / 10 })
          .then((r) => !cancelled && setReplacement(r))
          .catch(() => {}) // l'erreur de /predict suffit à signaler l'API
      }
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

  return { result, replacement, curve, loading, error, mode: apiClient.mode }
}
