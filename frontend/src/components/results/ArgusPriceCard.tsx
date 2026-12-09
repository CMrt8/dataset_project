/**
 * Prix ARGUS de la batterie du véhicule choisi. `group` : groupe déjà confirmé pour ce véhicule
 * (flotte), le prix s'affiche sans saisie. Une autre référence OEM peut être saisie ; si elle renvoie
 * plusieurs groupes (marchés), l'utilisateur choisit, jamais le premier par défaut.
 */
import { useEffect, useState, type FormEvent } from 'react'
import { findArgusGroups, quoteArgus, type ArgusGroup, type ArgusQuote } from '../../api/argus'
import { renderPriceCard } from '../../lib/argusCard'

export function ArgusPriceCard({ group }: { group?: { code: string; oem: string } }) {
  const [oem, setOem] = useState(group?.oem ?? '')
  const [groups, setGroups] = useState<ArgusGroup[] | null>(null)
  const [code, setCode] = useState<string | null>(group?.code ?? null)
  const [quote, setQuote] = useState<ArgusQuote | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!code) return setQuote(null)
    let cancelled = false
    quoteArgus(code)
      .then((q) => !cancelled && setQuote(q))
      .catch(() => !cancelled && setQuote(null))
    return () => {
      cancelled = true
    }
  }, [code])

  async function search(e: FormEvent) {
    e.preventDefault()
    setCode(null)
    setGroups(null)
    if (!oem.trim()) return
    setBusy(true)
    try {
      const found = await findArgusGroups(oem)
      setGroups(found)
      if (found.length === 1) setCode(found[0].code)
    } catch {
      setGroups([])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div id="argus-price-card" dangerouslySetInnerHTML={{ __html: renderPriceCard(quote) }} />
      <form onSubmit={search} className="flex gap-2">
        <label className="sr-only" htmlFor="argus-oem">
          Référence OEM du pack
        </label>
        <input
          id="argus-oem"
          value={oem}
          onChange={(e) => setOem(e.target.value)}
          placeholder="Référence OEM du pack, ex. 0Z1915911FB"
          className="min-w-0 flex-1 rounded-lg border border-ink-600/60 bg-ink-800/50 px-3 py-1.5 font-mono text-xs text-ink-100 placeholder:font-sans placeholder:text-ink-400 focus:border-accent/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg border border-accent/50 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/15 disabled:opacity-50"
        >
          {busy ? '…' : 'Chercher'}
        </button>
      </form>
      {groups && groups.length === 0 && <p className="text-xs text-ink-400">Référence inconnue de l’export ARGUS.</p>}
      {groups && groups.length > 1 && (
        <select
          aria-label="Groupe ARGUS"
          value={code ?? ''}
          onChange={(e) => setCode(e.target.value || null)}
          className="rounded-lg border border-ink-600/60 bg-ink-800/50 px-2 py-1.5 text-xs text-ink-100 focus:border-accent/60 focus:outline-none"
        >
          <option value="">Plusieurs marchés : choisissez le groupe</option>
          {groups.map((g) => (
            <option key={g.code} value={g.code}>
              {g.brand} {g.model} · {g.market} · {g.scope}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
