/**
 * Prix ARGUS de la batterie (module ARGUS du 9/12/2026). L'export source reste côté API :
 * le navigateur ne reçoit que les groupes d'une référence OEM (sans prix) puis les agrégats
 * du groupe confirmé. En simulation (pas de VITE_API_URL), aucun prix : « Prix non disponible ».
 */
import { API_URL, apiClient } from './client'

/** Groupe ARGUS d'une référence OEM (miroir de argus.find_groups). */
export interface ArgusGroup {
  code: string
  brand: string
  model: string
  reference: string
  market: string
  scope: string
}

/** Agrégats autorisés d'un groupe (miroir de argus.quote_recent). */
export interface ArgusQuote {
  status: 'indicative' | 'insufficient_sample' | 'technical_review_required' | 'unknown_group' | 'unavailable'
  mode: 'recent'
  currency: 'EUR'
  price: number | null
  q1: number | null
  q3: number | null
  sellers: number
  as_of: string
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`API ${res.status} sur ${path}`)
  return (await res.json()) as T
}

export async function findArgusGroups(oem: string): Promise<ArgusGroup[]> {
  if (apiClient.mode === 'mock') return []
  const res = await get<{ groups: ArgusGroup[] }>(`/argus/groups?oem=${encodeURIComponent(oem)}`)
  return res.groups
}

export async function quoteArgus(code: string): Promise<ArgusQuote> {
  return get<ArgusQuote>(`/argus/quote/${encodeURIComponent(code)}`)
}
