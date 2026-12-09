"""Prix ARGUS des batteries : portage Python de argus-prices.mjs (export V40.16, 9/12/2026).

L'export source (api/data/argus_prices.json) reste côté serveur : il contient les URL et
références de stock des vendeurs. Le navigateur ne reçoit que des agrégats (statut, médiane,
Q1, Q3, nombre de vendeurs, date). Le fichier est hors git (dépôt public) ; il entre dans
l'image par .gcloudignore.

Règles reprises du module d'origine :
  - tranche = quartiles Q1–Q3 des prix par entité vendeuse, pas le minimum ni le maximum ;
  - mode « recent » seul exposé : captures de 30 jours au plus, au moins trois vendeurs,
    aucune alerte technique ;
  - aucun groupe choisi d'office : la référence OEM peut renvoyer plusieurs groupes,
    l'utilisateur choisit.
"""
from __future__ import annotations

import json
import math
import unicodedata
from datetime import date
from functools import lru_cache
from pathlib import Path

DATA_PATH = Path(__file__).parent / "data" / "argus_prices.json"
RECENT_DAYS = 30
MIN_SELLERS = 3


@lru_cache(maxsize=1)
def load() -> dict | None:
    """Export ARGUS, ou None s'il est absent ou incompatible."""
    try:
        data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if data.get("schema_version") != 1 or data.get("currency") != "EUR" or data.get("fiscal_basis") != "ttc_standard":
        return None
    return data


def normalize_oem(s: str | None) -> str:
    """Comme normalizeOEM : NFKC, majuscules, sans espaces ni tirets."""
    s = unicodedata.normalize("NFKC", str(s or "")).upper()
    return "".join(c for c in s if c != "-" and not c.isspace())


def _percentile(values: list[float], p: float) -> float:
    """Interpolation linéaire, identique au percentile du module JS."""
    a = sorted(values)
    k = (len(a) - 1) * p
    i = math.floor(k)
    return a[i] + (a[min(i + 1, len(a) - 1)] - a[i]) * (k - i)


def find_groups(oem: str) -> list[dict]:
    """Groupes dont la référence correspond, sans prix ni source."""
    data = load()
    n = normalize_oem(oem)
    if not data or not n:
        return []
    return [
        {k: g.get(k) for k in ("code", "brand", "model", "reference", "market", "scope")}
        for g in data["groups"]
        if normalize_oem(g.get("reference")) == n
    ]


def quote_recent(code: str, as_of: date | None = None) -> dict:
    """Prix indicatif d'un groupe en mode « recent », réduit aux agrégats autorisés."""
    data = load()
    today = as_of or date.today()
    empty = {"status": "unavailable", "mode": "recent", "currency": "EUR", "price": None, "q1": None, "q3": None, "sellers": 0, "as_of": today.isoformat()}
    if not data:
        return empty
    elapsed = (today - date.fromisoformat(data["as_of"])).days
    if elapsed < 0:
        return empty
    g = next((g for g in data["groups"] if g["code"] == code), None)
    if g is None:
        return {**empty, "status": "unknown_group"}

    per_seller = []
    for entity in g["entities"]:
        prices = [
            s["price_eur"]
            for s in entity["sources"]
            if s.get("capture_eligible_at_export")
            and isinstance(s.get("age_days_at_export"), (int, float))
            and s["age_days_at_export"] + elapsed <= RECENT_DAYS
        ]
        if prices:
            per_seller.append(_percentile(prices, 0.5))
    n = len(per_seller)

    if g.get("technical_alert"):
        status = "technical_review_required"
    elif n < MIN_SELLERS:
        status = "insufficient_sample"
    else:
        status = "indicative"
    ok = status == "indicative"
    return {
        **empty,
        "status": status,
        "price": _percentile(per_seller, 0.5) if ok else None,
        "q1": _percentile(per_seller, 0.25) if ok else None,
        "q3": _percentile(per_seller, 0.75) if ok else None,
        "sellers": n,
    }
