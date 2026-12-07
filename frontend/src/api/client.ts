/**
 * Client d'API interchangeable.
 *
 *  - MockBatteryClient : simulation locale (par défaut).
 *  - HttpBatteryClient : appelle l'API FastAPI dont l'URL est lue dans
 *    la variable d'environnement VITE_API_URL (ex. https://xxx.run.app).
 *    En production, la valeur vient de .env.production, ou de la variable
 *    VITE_API_URL passée au build (Dockerfile, make deploy_web).
 *
 * Sélection : si VITE_API_URL est définie et VITE_API_MODE !== "mock",
 * le client HTTP est utilisé ; sinon le mock.
 */
import { simulatePrediction, simulateReplacement } from './simulation'
import type {
  BatchResponse,
  BatteryApiClient,
  HealthResponse,
  PredictionInput,
  PredictionResponse,
  ReplacementInput,
  ReplacementResponse,
} from './types'

const MOCK_LATENCY_MS = 0

export class MockBatteryClient implements BatteryApiClient {
  readonly mode = 'mock' as const

  async health(): Promise<HealthResponse> {
    return { status: 'ok', model: 'mock-simulation' }
  }

  async predict(input: PredictionInput): Promise<PredictionResponse> {
    if (MOCK_LATENCY_MS > 0) await new Promise((r) => setTimeout(r, MOCK_LATENCY_MS))
    return simulatePrediction(input)
  }

  async predictBatch(items: PredictionInput[]): Promise<PredictionResponse[]> {
    return items.map(simulatePrediction)
  }

  async predictReplacement(input: ReplacementInput): Promise<ReplacementResponse> {
    return simulateReplacement(input)
  }
}

export class HttpBatteryClient implements BatteryApiClient {
  readonly mode = 'api' as const
  private readonly baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      ...init,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`API ${res.status} ${res.statusText} sur ${path}: ${text}`)
    }
    return (await res.json()) as T
  }

  health(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/health')
  }

  predict(input: PredictionInput): Promise<PredictionResponse> {
    return this.request<PredictionResponse>('/predict', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }

  async predictBatch(items: PredictionInput[]): Promise<PredictionResponse[]> {
    const res = await this.request<BatchResponse>('/predict/batch', {
      method: 'POST',
      body: JSON.stringify({ items }),
    })
    return res.predictions
  }

  predictReplacement(input: ReplacementInput): Promise<ReplacementResponse> {
    return this.request<ReplacementResponse>('/predict/replacement', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }
}

/** URL de l'API lue au build (VITE_API_URL), sans slash final ; vide en simulation. */
export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '')

export function createClient(): BatteryApiClient {
  const mode = import.meta.env.VITE_API_MODE as string | undefined
  if (API_URL && mode !== 'mock') return new HttpBatteryClient(API_URL)
  return new MockBatteryClient()
}

export const apiClient: BatteryApiClient = createClient()
