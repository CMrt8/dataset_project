import { createContext, useContext, type MutableRefObject } from 'react'
import type { CurvePoint, PredictionResponse } from '../api/types'

export type Phase = 'parked' | 'starting' | 'driving'

/** État mutable partagé par les composants de la scène (mis à jour chaque frame). */
export interface Runtime {
  phase: Phase
  /** Instant (clock) du démarrage. */
  startedAt: number
  /** 0 = systèmes éteints, 1 = allumés. */
  power: number
  /** Vitesse simulée en km/h. */
  speed: number
  prediction: PredictionResponse | null
  chemistry: string
  packKwh: number
  tempC: number
  /** Couleur LED d'ambiance (hex). */
  ledColor: string
  /** Paysage courant, lissé : 0 paradis, 0.5 crépuscule, 1 enfer (voir world.ts). */
  world: number
  /** Courbe de dégradation projetée, affichée sur l'écran central. */
  curve: CurvePoint[]
  /** Vrai quand la souris est sur l'écran central : le regard ne suit plus la souris. */
  lookLocked: boolean
}

export const RuntimeContext = createContext<MutableRefObject<Runtime> | null>(null)

export function useRuntime(): MutableRefObject<Runtime> {
  const ctx = useContext(RuntimeContext)
  if (!ctx) throw new Error('RuntimeContext manquant')
  return ctx
}
