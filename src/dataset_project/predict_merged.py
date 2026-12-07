
# import des packages
import pandas as pd
import joblib
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2] # Permet de se mettre dans le directory de base du projet: __file__ donnne le chemin du fichier .py et parents[2] permet de remonter de 3 niveaux au-dessus du fichier

# Fonction pour prédire RUL
def predict_rul(profile: dict) -> int:
    rul_model_path = BASE_DIR / "models" / "best_RUL_pipe.joblib" # chemin pour accéder au modèle
    rul_model = joblib.load(rul_model_path) #on charge le modele
    rul_input = pd.DataFrame([profile]).reindex(columns=rul_model.feature_names_in_) # Permet de réajuster l'ordre etc des colonnes pour avoir le même format d'entrée qu'à l'entrainement du modele
    rul_pred = float(rul_model.predict(rul_input)[0]) # on prédit sur les nouvelles données d'entrée
    return max(0, round(rul_pred))  # On retourne le résultat. Le modèle linéaire peut sortir des valeurs négatives, d'où le max(0 etc)

# Fonction pour prédire failure risk binaire
def predict_failure_risk_bin(profile: dict) -> str:
    fail_risk_bin_model_path = BASE_DIR / "models" / "best_FAIL_bin_pipe.joblib"
    fail_risk_bin_model = joblib.load(fail_risk_bin_model_path)
    fail_risk_bin_input = pd.DataFrame([profile]).reindex(columns=fail_risk_bin_model.feature_names_in_)
    fail_risk_bin_pred = int(fail_risk_bin_model.predict(fail_risk_bin_input)[0])
    fail_risk_bin_labels = {0: "No risk", 1: "Risk"}
    return fail_risk_bin_labels[fail_risk_bin_pred]

# Fonction pour prédire failure risk multiclasse
def predict_failure_risk_mult(profile: dict) -> str:
    fail_risk_mult_model_path = BASE_DIR / "models" / "best_FAIL_mult_pipe.joblib"
    fail_risk_mult_model = joblib.load(fail_risk_mult_model_path)
    fail_risk_mult_input = pd.DataFrame([profile]).reindex(columns=fail_risk_mult_model.feature_names_in_)
    fail_risk_mult_pred = int(fail_risk_mult_model.predict(fail_risk_mult_input)[0])
    fail_risk_mult_labels = {0: "Low Risk", 1: "Medium Risk", 2: "High Risk"}
    return fail_risk_mult_labels[fail_risk_mult_pred]

# Fonction prédire tous les modèles (fait appel à chaque fonction de prédiction ci-dessus)
def predict_all(profile: dict) -> dict:
    profile = dict(profile)
    all_predictions = {"rul_cycles": predict_rul(profile),
        "failure_risk_bin": predict_failure_risk_bin(profile),
        "failure_risk_mult": predict_failure_risk_mult(profile)}
    return all_predictions
