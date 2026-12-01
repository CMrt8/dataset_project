"""Entraîne le modèle SOH et l'exporte avec joblib.

Reproduit le prétraitement du notebook `notebooks/thomas_soh_model.ipynb` :
reconstitution des colonnes constantes par batterie, exclusion des fuites,
imputation, encodage one-hot, HistGradientBoosting sans internal_resistance_mohm.

Usage :
    uv run python -m dataset_project.train_soh
    MODEL_TARGET=gcs BUCKET_NAME=<bucket> uv run python -m dataset_project.train_soh   # + envoi au bucket

Le script évalue d'abord sur un jeu de test 80/20 séparé par battery_id
(aucune batterie commune), puis réentraîne sur toutes les lignes avant
d'exporter. Les métriques du test sont écrites à côté du modèle en JSON.
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from dataset_project.features import (
    CAT_FEATURES, FEATURES, NUM_FEATURES, TARGET,
    add_derived_features, fill_constant_by_battery, load_raw,
)
from dataset_project.registry import model_target, upload_file

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATA = ROOT / "raw_data" / "ev_battery_health.csv"
DEFAULT_OUT = ROOT / "models" / "soh_hgb.joblib"


def build_pipeline(random_state: int = 42) -> Pipeline:
    """Imputation + one-hot + HistGradientBoosting, mêmes hyperparamètres que le notebook."""
    preprocessor = ColumnTransformer([
        ("num", SimpleImputer(strategy="median"), NUM_FEATURES),
        ("cat", Pipeline([
            ("impute", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore")),
        ]), CAT_FEATURES),
    ])
    model = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, random_state=random_state)
    return Pipeline([("pre", preprocessor), ("model", model)])


def prepare(df: pd.DataFrame) -> pd.DataFrame:
    """Prétraitement d'entraînement : reconstitution par batterie puis features dérivées."""
    return add_derived_features(fill_constant_by_battery(df))


def evaluate(df: pd.DataFrame, random_state: int) -> dict:
    """Entraîne sur 80 % des batteries, mesure sur les 20 % restantes."""
    y = df[TARGET]
    groups = df["battery_id"]
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=random_state)
    train_idx, test_idx = next(splitter.split(df, y, groups))
    assert not set(groups.iloc[train_idx]) & set(groups.iloc[test_idx]), "batteries communes train/test"

    pipe = build_pipeline(random_state)
    pipe.fit(df.iloc[train_idx][FEATURES], y.iloc[train_idx])
    pred = pipe.predict(df.iloc[test_idx][FEATURES])
    y_test = y.iloc[test_idx]

    baseline = np.full(len(test_idx), y.iloc[train_idx].median())
    return {
        "n_train_rows": int(len(train_idx)),
        "n_test_rows": int(len(test_idx)),
        "n_train_batteries": int(groups.iloc[train_idx].nunique()),
        "n_test_batteries": int(groups.iloc[test_idx].nunique()),
        "mae": round(float(mean_absolute_error(y_test, pred)), 3),
        "rmse": round(float(np.sqrt(mean_squared_error(y_test, pred))), 3),
        "r2": round(float(r2_score(y_test, pred)), 4),
        "baseline_median_mae": round(float(mean_absolute_error(y_test, baseline)), 3),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Entraîne et exporte le modèle SOH.")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA, help="CSV Kaggle (défaut : raw_data/ev_battery_health.csv)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="fichier joblib de sortie (défaut : models/soh_hgb.joblib)")
    parser.add_argument("--random-state", type=int, default=42)
    parser.add_argument("--skip-eval", action="store_true", help="ne pas faire l'évaluation 80/20, entraîner directement sur tout")
    args = parser.parse_args()

    print(f"Lecture de {args.data}")
    df = prepare(load_raw(args.data))
    print(f"{len(df)} lignes, {df['battery_id'].nunique()} batteries, {len(FEATURES)} features")

    metrics = {}
    if not args.skip_eval:
        print("Évaluation 80/20 par battery_id…")
        metrics = evaluate(df, args.random_state)
        print(f"  MAE = {metrics['mae']:.2f} pt  RMSE = {metrics['rmse']:.2f}  R² = {metrics['r2']:.3f}"
              f"  (baseline médiane : MAE {metrics['baseline_median_mae']:.2f})")

    print("Entraînement final sur toutes les lignes…")
    pipe = build_pipeline(args.random_state)
    pipe.fit(df[FEATURES], df[TARGET])

    args.out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipe, args.out)
    meta = {
        "target": TARGET,
        "features": FEATURES,
        "model": "HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05)",
        "excluded_leaks": ["capacity_fade_pct", "remaining_useful_life_cycles",
                           "failure_risk_label", "degradation_category", "internal_resistance_mohm"],
        "sklearn_version": sklearn.__version__,
        "pandas_version": pd.__version__,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "n_rows": int(len(df)),
        "holdout_metrics": metrics,
    }
    meta_path = args.out.with_suffix(".json")
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    print(f"Modèle écrit : {args.out} ({args.out.stat().st_size / 1e6:.1f} Mo)")
    print(f"Métadonnées  : {meta_path}")
    if model_target() == "gcs":
        for path in (args.out, meta_path):
            print(f"Envoyé       : {upload_file(path)}")


if __name__ == "__main__":
    main()
