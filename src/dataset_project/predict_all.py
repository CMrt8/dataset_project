"""Prédictions des quatre modèles à partir d'un seul profil de batterie.

Un profil est un dictionnaire dont les clés reprennent les colonnes du dataset
Kaggle (``chemistry``, ``cycle_count``, ``battery_age_days``...). Les colonnes
absentes sont laissées vides : chaque pipeline les complète avec ses propres
valeurs d'imputation.

Chaque modèle est chargé via ``registry.load_model`` (local ou bucket selon
MODEL_TARGET). Si un modèle est absent ou plante, son champ vaut ``None`` et
son nom est ajouté à ``unavailable`` : les autres prédictions sont quand même
renvoyées.
"""

import logging

import numpy as np
import pandas as pd

from dataset_project.features import FEATURES, add_derived_features
from dataset_project.registry import load_model

logger = logging.getLogger(__name__)

# Nom du fichier de chaque modèle, dans models/ ou dans le bucket.
MODEL_FILES = {
    "soh": "soh_hgb.joblib",                       # Thomas, train_soh.py
    "rul": "rul_baseline.joblib",                  # Corentin, train.py
    "degradation": "degradation_model.joblib",     # Raphaël, train_degradation.py
    "failure_risk": "failure_risk_model.joblib",   # Fabian, train_failure_risk.py
}

# Modèles à plusieurs fichiers, hors des quatre prédictions de /predict (statut dans /health).
EXTRA_FILES = {
    "replacement": [                                # Raphaël, predict_replacement.py
        "replacement_models_v3.joblib",
        "replacement_margins_v3.joblib",
        "replacement_config_v3.joblib",
    ],
}

DEGRADATION_LABELS = {0: "Normal", 1: "Accelerated", 2: "Critical"}
FAILURE_RISK_LABELS = {0: "Low", 1: "Medium", 2: "High"}


def _row_for(model, profile: dict) -> pd.DataFrame:
    """Une ligne avec exactement les colonnes vues par le modèle à l'entraînement."""
    return pd.DataFrame([profile]).reindex(columns=model.feature_names_in_)


def predict_soh(profile: dict) -> float:
    """SOH prédit, en %, arrondi au dixième (aussi le point de départ de la date de remplacement)."""
    return _predict_soh(profile)


def _predict_soh(profile: dict) -> float:
    model = load_model(MODEL_FILES["soh"])
    row = add_derived_features(pd.DataFrame([profile]))
    # Sans dates, l'âge calculé par les dates est identique à battery_age_days.
    row["age_days_from_dates"] = row["age_days_from_dates"].fillna(row.get("battery_age_days"))
    soh = float(model.predict(row.reindex(columns=FEATURES))[0])
    return round(float(np.clip(soh, 0, 100)), 1)


def _predict_rul(profile: dict) -> int:
    model = load_model(MODEL_FILES["rul"])
    rul = float(model.predict(_row_for(model, profile))[0])
    return max(0, round(rul))  # le modèle linéaire peut sortir des valeurs négatives


def _predict_degradation(profile: dict) -> str:
    model = load_model(MODEL_FILES["degradation"])
    return DEGRADATION_LABELS[int(model.predict(_row_for(model, profile))[0])]


def _predict_failure_risk(profile: dict) -> str:
    model = load_model(MODEL_FILES["failure_risk"])
    return FAILURE_RISK_LABELS[int(model.predict(_row_for(model, profile))[0])]


def predict_all(profile: dict) -> dict:
    """Renvoie SOH, RUL, catégorie de dégradation et risque de panne."""
    result = {"soh_pct": None, "rul_cycles": None, "degradation_category": None,
              "failure_risk": None, "unavailable": []}
    profile = dict(profile)

    steps = [
        ("soh", "soh_pct", _predict_soh),
        ("rul", "rul_cycles", _predict_rul),
        ("degradation", "degradation_category", _predict_degradation),
        ("failure_risk", "failure_risk", _predict_failure_risk),
    ]
    for name, field, func in steps:
        try:
            result[field] = func(profile)
        except Exception as exc:  # modèle absent, version incompatible, colonne manquante...
            logger.warning("Modèle %s indisponible : %s: %s", name, type(exc).__name__, exc)
            result["unavailable"].append(name)
            continue
        if name == "soh" and "capacity_fade_pct" not in profile:
            # Le modèle de risque actuel attend la perte de capacité (= 100 - SOH) :
            # on lui donne celle du SOH prédit, jamais une valeur saisie.
            profile["capacity_fade_pct"] = round(100 - result["soh_pct"], 2)
    return result


def models_status() -> dict:
    """Disponibilité de chaque modèle (pour /health)."""
    status = {}
    for name, filenames in {**{k: [v] for k, v in MODEL_FILES.items()}, **EXTRA_FILES}.items():
        try:
            for filename in filenames:
                load_model(filename)
            status[name] = True
        except Exception:
            status[name] = False
    return status
