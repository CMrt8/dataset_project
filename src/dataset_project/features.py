"""Préparation des features pour le modèle SOH (state_of_health_pct).

Ce module est partagé entre l'entraînement (train_soh.py) et l'API : la même
fonction `add_derived_features` doit être appliquée aux lignes envoyées
au modèle, sinon les colonnes dérivées des dates manqueront.
"""

import pandas as pd

TARGET = "state_of_health_pct"

# Colonnes qui trahissent la cible (dérivées du SOH par le générateur) :
# jamais en entrée du modèle.
LEAKS = [
    "capacity_fade_pct",            # = 100 - SOH exactement
    "remaining_useful_life_cycles",
    "failure_risk_label",
    "degradation_category",
    "internal_resistance_mohm",     # corrélation -0,93 avec le SOH, non mesurable en amont
]

IDS = ["battery_id", "observation_id"]
DATES = ["manufacture_date", "observation_date", "last_service_date"]

# Colonnes constantes pour une batterie donnée : si une valeur manque sur une
# ligne, on la retrouve sur une autre ligne de la même batterie.
CONST_BY_BATTERY = [
    "chemistry", "manufacturer", "vehicle_model",
    "pack_capacity_kwh", "manufacture_date", "climate_zone",
]

CAT_FEATURES = [
    "chemistry", "manufacturer", "vehicle_model", "climate_zone", "bms_firmware_version",
]

NUM_FEATURES = [
    "pack_capacity_kwh",
    "battery_age_days",
    "cycle_count",
    "avg_daily_distance_km",
    "avg_charging_power_kw",
    "fast_charge_ratio",
    "avg_depth_of_discharge_pct",
    "avg_state_of_charge_pct",
    "charge_cycles_per_month",
    "total_energy_throughput_kwh",
    "avg_ambient_temp_c",
    "humidity_pct",
    "altitude_m",
    "voltage_avg_v",
    "current_avg_a",
    "charge_time_avg_min",
    "peak_temp_during_fast_charge_c",
    "service_count",
    "recall_flag",
    # dérivées des dates (voir add_derived_features)
    "days_since_service",
    "age_days_from_dates",
]

FEATURES = NUM_FEATURES + CAT_FEATURES


def load_raw(path) -> pd.DataFrame:
    """Lit le CSV Kaggle en convertissant les trois colonnes de dates."""
    return pd.read_csv(path, parse_dates=DATES)


def fill_constant_by_battery(df: pd.DataFrame) -> pd.DataFrame:
    """Reconstitue les colonnes constantes par batterie (étape d'entraînement).

    À l'inférence, l'API reçoit une ligne isolée : cette étape n'a pas de
    sens et c'est l'imputation du pipeline qui prend le relais.
    """
    df = df.copy()
    for col in CONST_BY_BATTERY:
        df[col] = df.groupby("battery_id")[col].transform(lambda s: s.ffill().bfill())
    return df


def add_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    """Ajoute les deux features calculées à partir des dates.

    Fonctionne aussi sur une seule ligne (cas de l'API). Les dates peuvent
    arriver en texte : elles sont converties ici.
    """
    df = df.copy()
    for col in DATES:
        if col in df.columns:
            df[col] = pd.to_datetime(df[col], errors="coerce")
        else:
            df[col] = pd.NaT
    df["days_since_service"] = (df["observation_date"] - df["last_service_date"]).dt.days
    df["age_days_from_dates"] = (df["observation_date"] - df["manufacture_date"]).dt.days
    return df


def to_model_input(df: pd.DataFrame) -> pd.DataFrame:
    """Renvoie exactement les colonnes attendues par le pipeline, dans l'ordre.

    Les colonnes absentes sont créées vides : le pipeline les impute.
    """
    df = add_derived_features(df)
    return df.reindex(columns=FEATURES)
