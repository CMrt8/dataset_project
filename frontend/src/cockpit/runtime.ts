import { createContext, useContext, type MutableRefObject } from 'react'
import type { PredictionResponse, ReplacementResponse } from '../api/types'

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
  /** Date de remplacement estimée (écran de gauche). */
  replacement: ReplacementResponse | null
  /** Couleur LED d'ambiance (hex). */
  ledColor: string
  /** Paysage courant, lissé : 0 paradis, 0.5 crépuscule, 1 enfer (voir world.ts). */
  world: number
  /** Vrai quand la souris est sur l'écran central : le regard ne suit plus la souris. */
  lookLocked: boolean
  /** Titre de l'écran de gauche : la voiture choisie, ex. « Citadine · 2021 · 110 000 km ». */
  carLabel: string
  /** Bulle d'explication de la durée de vie, ouverte au survol du « i ». */
  info: boolean
  /** Vrai quand le conducteur se penche vers l'écran de droite (clic sur l'écran). */
  focus: boolean
  mode: 'mock' | 'api'
}

export const RuntimeContext = createContext<MutableRefObject<Runtime> | null>(null)

export function useRuntime(): MutableRefObject<Runtime> {
  const ctx = useContext(RuntimeContext)
  if (!ctx) throw new Error('RuntimeContext manquant')
  return ctx
}
