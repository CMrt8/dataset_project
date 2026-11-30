from fastapi import FastAPI

from src.dataset_project.predict import (
    predict_rul
)

app = FastAPI()

@app.get("/")
def root():

    return {
        "message": "API is running"
    }


@app.get("/predict")
def predict(
    battery_age_days: int,
    cycle_count: int,
    avg_daily_distance_km: float,
    fast_charge_ratio: float,
    avg_ambient_temp_c: float
):

    prediction = predict_rul(
        battery_age_days=battery_age_days,
        cycle_count=cycle_count,
        avg_daily_distance_km=avg_daily_distance_km,
        fast_charge_ratio=fast_charge_ratio,
        avg_ambient_temp_c=avg_ambient_temp_c
    )

    return {
        "predicted_rul": prediction
    }
