import joblib
import pandas as pd

from pathlib import Path

#Loading model
MODEL_PATH = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "models"
    / "rul_baseline.joblib"
)

model = joblib.load(MODEL_PATH)

def predict_rul(
    battery_age_days,
    cycle_count,
    avg_daily_distance_km,
    fast_charge_ratio,
    avg_ambient_temp_c
):

    X = pd.DataFrame([{
        "battery_age_days": battery_age_days,
        "cycle_count": cycle_count,
        "avg_daily_distance_km": avg_daily_distance_km,
        "fast_charge_ratio": fast_charge_ratio,
        "avg_ambient_temp_c": avg_ambient_temp_c
    }])

    prediction = model.predict(X)

    return float(prediction[0])
