"""Date de remplacement : dans combien de mois la santé passe-t-elle sous 80 % ?

Modèle de Raphaël (PR #14) : une régression linéaire par chimie du SOH sur le
kilométrage total et l'âge, projetée mois par mois le long de l'usage courant,
décalée pour passer par le SOH actuel, avec une fourchette p10 / p90 mesurée à
6 et 12 mois puis extrapolée en racine du temps au-delà.

Trois fichiers dans le bucket (``make upload MODELS=...``) :

- ``replacement_models_v3.joblib`` : ``{chimie: LinearRegression}`` ;
- ``replacement_margins_v3.joblib`` : ``{horizon_mois: (p10, p90)}`` ;
- ``replacement_config_v3.joblib`` : bornes du dataset par chimie, variables,
  horizon fiable, jours par mois.

Entrées : la chimie, les km par mois, l'âge en jours et le SOH de départ (celui
prédit par le modèle SOH dans l'API). ``total_km`` n'existe pas dans le dataset :
c'est ``avg_daily_distance_km × battery_age_days``.
"""

from datetime import date
from functools import lru_cache

import numpy as np
import pandas as pd

from dataset_project.registry import load_model

MODEL_FILES = {
    "models": "replacement_models_v3.joblib",
    "margins": "replacement_margins_v3.joblib",
    "config": "replacement_config_v3.joblib",
}

EOL_SOH_PCT = 80.0
MAX_MONTHS = 70

# Réponse toujours complète : le front ne gère qu'une seule forme.
EMPTY = {
    "status": None,
    "soh_pct": None,
    "months": None,
    "months_early": None,
    "months_late": None,
    "date": None,
    "date_early": None,
    "date_late": None,
    "max_month": None,
    "data_limit_years": None,
    "message": "",
    "warning": None,
    "curve": [],
}


@lru_cache(maxsize=1)
def _bundle():
    """Les trois fichiers, chargés une fois (local ou bucket selon MODEL_TARGET)."""
    return {name: load_model(filename) for name, filename in MODEL_FILES.items()}


def add_months(day: date, months: int) -> date:
    """``day`` + ``months`` mois, le jour borné à la fin du mois (sans dateutil)."""
    total = day.month - 1 + months
    year, month = day.year + total // 12, total % 12 + 1
    last = (date(year + (month == 12), month % 12 + 1, 1) - date(year, month, 1)).days
    return date(year, month, min(day.day, last))


def margin_at(margins: dict, max_reliable: int, months: int) -> tuple[float, float]:
    """Marges p10 / p90 à un horizon, interpolées puis élargies en √t au-delà de l'horizon fiable."""
    xs = sorted(margins)
    m = min(months, max_reliable)
    p10 = float(np.interp(m, xs, [margins[x][0] for x in xs]))
    p90 = float(np.interp(m, xs, [margins[x][1] for x in xs]))
    if months > max_reliable:
        factor = float(np.sqrt(months / max_reliable))
        p10 *= factor
        p90 *= factor
    return p10, p90


def predict_replacement(
    chemistry: str,
    km_per_month: float,
    age_days: float,
    soh_now: float,
    threshold: float = EOL_SOH_PCT,
    max_months: int = MAX_MONTHS,
    today: date | None = None,
) -> dict:
    """Mois avant le seuil, scénarios central / pessimiste / optimiste, dates et courbe.

    Lève ``ValueError`` sur des paramètres invalides (la route en fait un 422).
    """
    b = _bundle()
    models, margins, config = b["models"], b["margins"], b["config"]
    limits, features = config["limits"], config["features"]
    max_reliable, dpm = int(config["max_reliable"]), float(config["days_per_month"])
    today = today or date.today()

    if (
        not np.isfinite([km_per_month, age_days, soh_now]).all()
        or km_per_month < 0
        or age_days < 0
        or not 0 <= soh_now <= 100
    ):
        raise ValueError("Paramètres invalides.")

    result = dict(EMPTY, soh_pct=round(float(soh_now), 1))

    if chemistry not in models:
        return dict(result, status="insufficient_data", message="Chimie non disponible.")
    lim = limits.loc[chemistry]
    max_age, max_km = float(lim["battery_age_days"]), float(lim["total_km"])
    result["data_limit_years"] = round(max_age / 365.25, 2)

    if soh_now <= threshold:
        return dict(result, status="already_below", message="Seuil déjà atteint ou dépassé.")

    current_km = km_per_month * age_days / dpm
    if age_days >= max_age or current_km > max_km:
        return dict(result, status="insufficient_data", message="Batterie hors des limites du dataset.")

    # Dernier mois simulable sans sortir des bornes du dataset.
    last_month = 0
    for m in range(1, max_months + 1):
        if age_days + m * dpm > max_age or current_km + m * km_per_month > max_km:
            break
        last_month = m
    if last_month == 0:
        return dict(result, status="insufficient_data", message="Horizon de prédiction insuffisant.")

    model = models[chemistry]
    months = np.arange(0, last_month + 1)
    X = pd.DataFrame({
        "total_km": current_km + months * km_per_month,
        "battery_age_days": age_days + months * dpm,
    })
    predicted = model.predict(X[features])
    # Décalage constant : la courbe passe par le SOH actuel, la pente reste celle de la chimie.
    soh = predicted - predicted[0] + soh_now

    central = early = late = None
    curve = [{"month": 0, "soh": float(soh_now), "soh_low": float(soh_now), "soh_high": float(soh_now), "extrapolated": False}]
    for m in range(1, last_month + 1):
        p10, p90 = margin_at(margins, max_reliable, m)
        s = float(soh[m])
        curve.append({
            "month": m,
            "soh": float(np.clip(s, 0, 100)),
            "soh_low": float(np.clip(s + p10, 0, 100)),
            "soh_high": float(np.clip(s + p90, 0, 100)),
            "extrapolated": m > max_reliable,
        })
        if early is None and s + p10 <= threshold:
            early = m
        if central is None and s <= threshold:
            central = m
        if late is None and s + p90 <= threshold:
            late = m

    warning = None
    if last_month > max_reliable and (central is None or central > max_reliable or late is None or late > max_reliable):
        warning = f"Fourchette indicative, non validée au-delà de {max_reliable} mois. Actualisez le SOH dans 6 mois."

    final_age_years = (age_days + last_month * dpm) / 365.25
    if central is not None:
        years, rest = divmod(central, 12)
        message = "Seuil estimé dans " + (f"{years} an{'s' if years > 1 else ''} " if years else "") + (f"{rest} mois" if rest or not years else "")
    elif early is not None:
        message = (
            f"Passage au seuil de {threshold:.0f} % possible dans {early} mois selon le scénario pessimiste. "
            f"Seuil non atteint dans le scénario central sur les {last_month} mois simulés."
        )
    else:
        message = f"Seuil de {threshold:.0f} % non atteint jusqu'à {final_age_years:.1f} ans dans nos scénarios."

    to_date = lambda m: add_months(today, m).isoformat() if m is not None else None  # noqa: E731
    return dict(
        result,
        status="reached" if central is not None else "not_reached",
        months=central,
        months_early=early,
        months_late=late,
        date=to_date(central),
        date_early=to_date(early),
        date_late=to_date(late),
        max_month=last_month,
        message=message.strip(),
        warning=warning,
        curve=curve,
    )


def predict_replacement_for(profile: dict, soh_now: float, days_per_month: float = 30.4375) -> dict:
    """Même chose à partir d'un profil de l'API (``chemistry``, ``battery_age_days``, ``avg_daily_distance_km``)."""
    return predict_replacement(
        chemistry=profile["chemistry"],
        km_per_month=float(profile["avg_daily_distance_km"]) * days_per_month,
        age_days=float(profile["battery_age_days"]),
        soh_now=float(soh_now),
    )
