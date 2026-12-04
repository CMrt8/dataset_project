import joblib
import numpy as np
import pandas as pd

from pathlib import Path
from datetime import date
from dateutil.relativedelta import relativedelta

MODELS_DIR = Path(__file__).resolve().parents[2] / "models"

models_v3 = joblib.load(
    MODELS_DIR / "replacement_models_v3.joblib")

MARGINS = joblib.load(
    MODELS_DIR / "replacement_margins_v3.joblib")

config = joblib.load(
    MODELS_DIR / "replacement_config_v3.joblib")

limits_v3 = config["limits"]
features_v3 = config["features"]
MAX_RELIABLE = config["max_reliable"]
DAYS_PER_MONTH = config["days_per_month"]

def margin_at(months):

    xs = sorted(MARGINS)
    m = min(months, MAX_RELIABLE)

    p10 = np.interp(
        m, xs, [MARGINS[x][0] for x in xs])

    p90 = np.interp(
        m, xs, [MARGINS[x][1] for x in xs])

    if months > MAX_RELIABLE:

        factor = np.sqrt(months / MAX_RELIABLE)

        p10 *= factor
        p90 *= factor

    return p10, p90

def predict_replacement(
    models_v3,
    chemistry,
    km_per_month,
    age_days,
    soh_now,
    max_months=70,
    threshold=80.0):

    if chemistry not in models_v3:
        return {
            "status": "insufficient_data",
            "message": "Chimie non disponible."}

    if (
        not np.isfinite([km_per_month, age_days, soh_now]).all()
        or km_per_month < 0
        or age_days < 0
        or not 0 <= soh_now <= 100):
        raise ValueError("Paramètres invalides.")

    if soh_now <= threshold:
        return {
            "status": "already_below",
            "message": "Seuil déjà atteint ou dépassé."}

    model = models_v3[chemistry]

    lim = limits_v3.loc[chemistry]

    max_age = lim["battery_age_days"]
    max_km = lim["total_km"]

    current_km = km_per_month * age_days / DAYS_PER_MONTH

    if age_days >= max_age or current_km > max_km:
        return {
            "status": "insufficient_data",
            "message": "Batterie hors des limites du dataset."}

    def soh_at(m):

        age = age_days + m * DAYS_PER_MONTH
        km = current_km + m * km_per_month

        X = pd.DataFrame([{
            "total_km": km,
            "battery_age_days": age}])

        return model.predict(X[features_v3])[0]

    last_month = 0

    for m in range(1, max_months + 1):

        age = age_days + m * DAYS_PER_MONTH
        km = current_km + m * km_per_month

        if age > max_age or km > max_km:
            break

        last_month = m

    if last_month == 0:
        return {
            "status": "insufficient_data",
            "message": "Horizon de prédiction insuffisant."}

    offset = soh_now - soh_at(0)

    central = None
    early = None
    late = None

    curve = [{
        "month": 0,
        "soh": float(soh_now),
        "soh_low": float(soh_now),
        "soh_high": float(soh_now),
        "extrapolated": False}]

    for m in range(1, last_month + 1):

        soh = soh_at(m) + offset

        p10, p90 = margin_at(m)

        curve.append({
            "month": m,
            "soh": float(np.clip(soh, 0, 100)),
            "soh_low": float(np.clip(soh + p10, 0, 100)),
            "soh_high": float(np.clip(soh + p90, 0, 100)),
            "extrapolated": m > MAX_RELIABLE})

        if early is None and soh + p10 <= threshold:
            early = m

        if central is None and soh <= threshold:
            central = m

        if late is None and soh + p90 <= threshold:
            late = m

    def to_date(m):

        if m is None:
            return None

        return date.today() + relativedelta(months=m)

    warning = None

    if last_month > MAX_RELIABLE and (
        central is None
        or central > MAX_RELIABLE
        or late is None
        or late > MAX_RELIABLE
    ):
        warning = (
            "Fourchette indicative non validée "
            "au-delà de 12 mois. "
            "Actualise ton SOH dans 6 mois."
        )

    final_age = (
        age_days + last_month * DAYS_PER_MONTH) / 365.25

    data_limit_years = round(max_age / 365.25, 2)

    if central is None:

        if early is not None:

            message = (
                f"Passage au seuil de {threshold:.0f} % "
                f"possible dans {early} mois "
                "selon le scénario pessimiste. "
                f"Seuil non atteint dans le scénario central "
                f"sur les {last_month} mois simulés. "
                "Au-delà, la date reste inconnue.")

        else:

            message = (
                f"Seuil de {threshold:.0f} % non atteint "
                f"jusqu'à {final_age:.2f} ans "
                "dans nos scénarios. "
                "Au-delà, la date reste inconnue.")

    else:

        message = (
            f"Seuil estimé dans "
            f"{central // 12} an(s) "
            f"{central % 12} mois.")

    return {
        "status": "reached" if central is not None else "not_reached",
        "months": central,
        "months_early": early,
        "months_late": late,
        "date": to_date(central),
        "date_early": to_date(early),
        "date_late": to_date(late),
        "max_month": last_month,
        "data_limit_years": data_limit_years,
        "simulation_end_age_years": round(final_age, 2),
        "message": message,
        "warning": warning,
        "curve": curve}
def predict_replacement_api(
    chemistry,
    km_per_month,
    age_days,
    soh_now):

    result = predict_replacement(
        models_v3=models_v3,
        chemistry=chemistry,
        km_per_month=km_per_month,
        age_days=age_days,
        soh_now=soh_now)

    if chemistry in limits_v3.index:
        result["data_limit_years"] = round(
            float(limits_v3.loc[
                chemistry, "battery_age_days"
            ]) / 365.25, 2
        )

    for key, value in result.items():

        if isinstance(value, date):
            result[key] = value.isoformat()

        elif isinstance(value, np.generic):
            result[key] = value.item()

    result.setdefault("curve", [])

    return result
