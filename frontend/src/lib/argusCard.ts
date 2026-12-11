/**
 * Carte « Prix de la batterie — ARGUS », reprise telle quelle de argus-prices.mjs (renderPriceCard).
 * Tranche affichée : quartiles Q1–Q3 des prix par vendeur, pas le minimum ni le maximum du marché.
 * Ne reçoit que des agrégats ; null ou données insuffisantes : « Prix non disponible ».
 */
import type { ArgusQuote } from '../api/argus'

export function renderPriceCard(result: ArgusQuote | null): string {
  const valid =
    result?.status === 'indicative' &&
    result.mode === 'recent' &&
    result.currency === 'EUR' &&
    Number.isFinite(result.sellers) &&
    result.sellers >= 3 &&
    [result.q1, result.price, result.q3].every((v) => Number.isFinite(v)) &&
    result.q1! >= 0 &&
    result.q1! <= result.price! &&
    result.price! <= result.q3!
  const start =
    '<section aria-label="Prix de la batterie ARGUS" style="box-sizing:border-box;width:100%;min-width:0;background:#131d2b;border:1px solid #29394b;border-radius:16px;padding:16px;color:#edf2fa;font-family:inherit"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:11px;letter-spacing:1.5px;color:#94a3b8;font-weight:600">PRIX DE LA BATTERIE <span style="color:#54d6b3">ARGUS</span></div>'
  const end = '<div style="font-size:12px;color:#94a3b8;margin-top:8px">Occasion · Prix d’annonce TTC indicatif · Hors transport et montage</div></section>'
  if (!valid || !result) return start + '<p style="font-size:19px;margin:14px 0;color:#94a3b8">Prix non disponible</p>' + end
  const price = result.price!
  const q1 = result.q1!
  const q3 = result.q3!
  const f0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
  const f2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const x = 74 + 185 * (q3 === q1 ? 0.5 : (price - q1) / (q3 - q1))
  const date = /^\d{4}-\d{2}-\d{2}$/.test(result.as_of ?? '') ? result.as_of : ''
  return (
    start +
    `<div style="font-size:clamp(24px,6vw,38px);font-weight:650;color:#54d6b3;line-height:1.2;margin:14px 0 2px;font-variant-numeric:tabular-nums">${f2.format(price)} €</div><div style="font-size:11px;color:#94a3b8">Prix médian indicatif</div><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 90" role="img" aria-label="Tranche centrale de ${f0.format(q1)} à ${f0.format(q3)} euros, médiane ${f2.format(price)} euros" style="display:block;width:100%;height:auto;margin-top:12px"><line x1="15" y1="28" x2="305" y2="28" stroke="#29394b" stroke-width="8" stroke-linecap="round"/><rect x="74" y="17" width="185" height="22" rx="4" fill="#27866d"/><line x1="${x}" x2="${x}" y1="7" y2="49" stroke="#edf2fa" stroke-width="2.5"/><g fill="#dce6ef" font-size="12" text-anchor="middle"><text x="74" y="65">${f0.format(q1)} €</text><text x="259" y="65">${f0.format(q3)} €</text></g><text x="160" y="84" font-size="11" fill="#94a3b8" text-anchor="middle">Tranche centrale Q1–Q3</text></svg><div style="font-size:11px;color:#94a3b8">${result.sellers} vendeurs · Captures de 30 jours maximum${date ? ' · Calcul au ' + date : ''}</div>` +
    end
  )
}
