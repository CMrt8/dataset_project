import { useMemo, useState } from 'react'

/**
 * Qualité adaptative des scènes 3D, pilotée par <PerformanceMonitor> (drei) :
 * la scène démarre à la densité de l'écran (plafonnée à 1,5), descend à 1 si les images ralentissent,
 * et passe en mode « léger » (sans bloom ni anticrénelage du compositeur) si le débit reste mauvais.
 * Pensé pour les téléphones, qui forment l'essentiel du public des démos.
 */
export function useAdaptiveQuality() {
  const max = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1.5)
  const [dpr, setDpr] = useState(max)
  const [low, setLow] = useState(false)
  const monitor = useMemo(
    () => ({
      flipflops: 3,
      onIncline: () => setDpr(max),
      onDecline: () => setDpr(1),
      onFallback: () => {
        setDpr(1)
        setLow(true)
      },
    }),
    [max],
  )
  return { dpr, low, monitor }
}
