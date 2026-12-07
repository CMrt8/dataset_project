/**
 * Contrat d'API D.A.T.A.S.E.T. — prédiction de santé de batterie EV.
 *
 * Ce fichier est la source de vérité partagée entre le front et l'API FastAPI.
 * Toute modification doit être répercutée des deux côtés.
 *
 * Endpoints attendus :
 *   GET  /health          -> HealthResponse
 *   POST /predict         -> body: PredictionInput,   réponse: PredictionResponse
 *   POST /predict/batch   -> body: BatchInput,        réponse: BatchResponse
 *   POST /predict/replacement -> body: ReplacementInput, réponse: ReplacementResponse
 *
 * Les noms de champs reprennent ceux du dataset Kaggle « EV Battery Health &
 * Degradation Dataset » pour éviter toute conversion côté API.
 */

/** Chimie de la cellule (colonne `chemistry` du dataset). */
export type Chemistry = 'LFP' | 'NMC' | 'NCA' | 'LMO'

export const CHEMISTRIES: readonly Chemistry[] = ['LFP', 'NMC', 'NCA', 'LMO'] as const

/** Niveau de risque de panne (colonne `failure_risk_label`). */
export type FailureRisk = 'Low' | 'Medium' | 'High'

/** Entrée d'une prédiction. Les champs optionnels sont les facteurs de stress. */
export interface PredictionInput {
  /** Chimie de la batterie. */
  chemistry: Chemistry
  /** Nombre de cycles de charge/décharge complets (>= 0). */
  cycle_count: number
  /** Âge calendaire de la batterie en jours (>= 0). */
  battery_age_days: number
  /** Énergie totale ayant transité dans le pack, en kWh (>= 0). */
  total_energy_throughput_kwh: number
  /** Capacité nominale du pack en kWh (> 0). */
  pack_capacity_kwh: number

  /** Température ambiante moyenne en °C (optionnel). */
  avg_ambient_temp_c?: number
  /** Profondeur de décharge moyenne en % (0–100, optionnel). */
  avg_depth_of_discharge_pct?: number
  /** Part des charges rapides (0–1, optionnel). */
  fast_charge_ratio?: number
}

/** Catégorie de dégradation (colonne `degradation_category`). Hors MVP, non affichée. */
export type DegradationCategory = 'Normal' | 'Accelerated' | 'Critical'

/**
 * Sortie d'une prédiction (miroir de `PredictionResponse` dans api/fast.py).
 *
 * Chaque champ vaut `null` quand le modèle correspondant n'est pas chargé
 * (fichier absent du bucket, erreur) : son nom figure alors dans `unavailable`.
 * Depuis le 3/12 au soir, le modèle de risque est dans le bucket.
 */
export interface PredictionResponse {
  /** State of Health prédit, en % (borné 55–100 dans le dataset). */
  soh_pct: number | null
  /** Remaining Useful Life : cycles restants avant SOH < 80 % (>= 0). */
  rul_cycles: number | null
  /** Risque de panne (risque de casse), `null` tant que le modèle n'est pas déployé. */
  failure_risk: FailureRisk | null
  /** Catégorie de dégradation (hors MVP). */
  degradation_category?: DegradationCategory | null
  /** Modèles indisponibles côté API : "soh", "rul", "degradation", "failure_risk". */
  unavailable?: string[]
}

export interface BatchInput {
  items: PredictionInput[]
}

export interface BatchResponse {
  /** Même ordre que `items` en entrée. */
  predictions: PredictionResponse[]
}

/** Entrée de la date de remplacement : le profil plus le kilométrage quotidien (colonne `avg_daily_distance_km`). */
export interface ReplacementInput extends PredictionInput {
  avg_daily_distance_km: number
}

/**
 * Statut de la date de remplacement :
 *  - reached : le seuil de 80 % est atteint dans l'horizon simulé (`months`, `date`) ;
 *  - not_reached : pas atteint sur `max_month` mois (au plus tôt `months_early` en scénario pessimiste) ;
 *  - already_below : la batterie est déjà sous 80 % ;
 *  - insufficient_data : hors des bornes du dataset (âge, kilométrage) ou chimie inconnue ;
 *  - unavailable : modèle absent côté API.
 */
export type ReplacementStatus = 'reached' | 'not_reached' | 'already_below' | 'insufficient_data' | 'unavailable'

export interface ReplacementPoint {
  month: number
  soh: number
  soh_low: number
  soh_high: number
  /** Au-delà de l'horizon validé (12 mois) : fourchette indicative. */
  extrapolated: boolean
}

/** Sortie de la date de remplacement (miroir de `ReplacementResponse` dans api/fast.py). Même forme quel que soit le statut. */
export interface ReplacementResponse {
  status: ReplacementStatus
  /** SOH de départ, celui prédit par le modèle SOH. */
  soh_pct: number | null
  /** Mois avant le seuil : scénario central, pessimiste (p10) et optimiste (p90). */
  months: number | null
  months_early: number | null
  months_late: number | null
  /** Dates ISO (AAAA-MM-JJ) correspondantes. */
  date: string | null
  date_early: string | null
  date_late: string | null
  /** Dernier mois simulable sans sortir des bornes du dataset. */
  max_month: number | null
  data_limit_years: number | null
  message: string
  warning: string | null
  curve: ReplacementPoint[]
}

export interface HealthResponse {
  status: 'ok'
  /** Identifiant du modèle servi, ex. "hgb-soh-v1". */
  model?: string
  /** Disponibilité de chaque modèle, ex. { soh: true, failure_risk: false }. */
  models?: Record<string, boolean>
}

/** Un point de la courbe de dégradation projetée. */
export interface CurvePoint {
  cycle_count: number
  soh_pct: number
}

/** Interface commune aux clients mock et réel. */
export interface BatteryApiClient {
  readonly mode: 'mock' | 'api'
  health(): Promise<HealthResponse>
  predict(input: PredictionInput): Promise<PredictionResponse>
  predictBatch(items: PredictionInput[]): Promise<PredictionResponse[]>
  predictReplacement(input: ReplacementInput): Promise<ReplacementResponse>
}

/** Bornes utilisées par les curseurs du front (cohérentes avec le dataset). */
export const INPUT_RANGES = {
  cycle_count: { min: 0, max: 3000, step: 10 },
  battery_age_days: { min: 0, max: 2200, step: 10 },
  total_energy_throughput_kwh: { min: 0, max: 200_000, step: 500 },
  /** Bornes globales ; la plage réelle dépend de la chimie (voir CAPACITY_BY_CHEMISTRY). */
  pack_capacity_kwh: { min: 40, max: 100, step: 1 },
  avg_ambient_temp_c: { min: -10, max: 45, step: 1 },
  avg_depth_of_discharge_pct: { min: 20, max: 100, step: 1 },
  fast_charge_ratio: { min: 0, max: 1, step: 0.01 },
} as const

/**
 * Capacité du pack observée dans le dataset, par chimie (tirage uniforme du
 * générateur, voir reports/dataset_report.md §6.1). Hors de ces plages, le
 * modèle extrapole : les curseurs sont bornés en conséquence.
 */
export const CAPACITY_BY_CHEMISTRY: Record<Chemistry, { min: number; max: number }> = {
  LFP: { min: 55, max: 82 },
  NMC: { min: 60, max: 100 },
  NCA: { min: 65, max: 100 },
  LMO: { min: 40, max: 60 },
}

export type RangeKey = keyof typeof INPUT_RANGES

/** Bornes d'un curseur pour une entrée donnée (la capacité dépend de la chimie). */
export function rangeFor(key: RangeKey, chemistry: Chemistry): { min: number; max: number; step: number } {
  if (key === 'pack_capacity_kwh') return { ...CAPACITY_BY_CHEMISTRY[chemistry], step: INPUT_RANGES.pack_capacity_kwh.step }
  return INPUT_RANGES[key]
}

/** Ramène la capacité dans la plage de la chimie. */
export function clampCapacity(input: PredictionInput): PredictionInput {
  const { min, max } = CAPACITY_BY_CHEMISTRY[input.chemistry]
  const kwh = Math.min(max, Math.max(min, input.pack_capacity_kwh))
  return kwh === input.pack_capacity_kwh ? input : { ...input, pack_capacity_kwh: kwh }
}

/** Change de chimie en gardant une capacité plausible pour la nouvelle chimie. */
export function withChemistry(input: PredictionInput, chemistry: Chemistry): PredictionInput {
  return clampCapacity({ ...input, chemistry })
}

export const DEFAULT_INPUT: PredictionInput = {
  chemistry: 'NMC',
  cycle_count: 500,
  battery_age_days: 700,
  total_energy_throughput_kwh: 28_000,
  pack_capacity_kwh: 75,
  avg_ambient_temp_c: 22,
  avg_depth_of_discharge_pct: 65,
  fast_charge_ratio: 0.3,
}

/** Seuil de fin de vie : SOH sous 80 % = batterie en fin de vie. */
export const EOL_SOH_PCT = 80
export const SOH_MIN = 55
export const SOH_MAX = 100
