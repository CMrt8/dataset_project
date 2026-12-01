import joblib
import pandas as pd

from pathlib import Path

#Loading model
MODEL_FAILURE_RISK_PATH = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "models"
    / "failure_risk_model.joblib"
)

model_failure_risk = joblib.load(MODEL_FAILURE_RISK_PATH)

# Rajout de valeurs par défaut dans le predict étant donné qu'il y a bcp de features

def predict_failure_risk(
    chemistry="LMO",
    manufacturer="StormCell",
    vehicle_model="Crossover-X2",
    pack_capacity_kwh=48.5,
    battery_age_days=693.0,
    cycle_count=991.0,
    climate_zone="cold",
    avg_daily_distance_km=120.3,
    avg_charging_power_kw=None,
    fast_charge_ratio=0.345,
    avg_depth_of_discharge_pct=65.7,
    avg_state_of_charge_pct=66.6,
    charge_cycles_per_month=29.5,
    total_energy_throughput_kwh=41968.2,
    avg_ambient_temp_c=-4.3,
    humidity_pct=60.2,
    altitude_m=390.0,
    internal_resistance_mohm=92.7,
    voltage_avg_v=None,
    current_avg_a=146.4,
    charge_time_avg_min=40.1,
    peak_temp_during_fast_charge_c=-1.3,
    capacity_fade_pct=19.13,
    service_count=4.0,
    last_service_date="2023-12-25",
    bms_firmware_version="BMS_v2.1",
    recall_flag=0.0,
):
    X = pd.DataFrame([{
        "chemistry": chemistry,
        "manufacturer": manufacturer,
        "vehicle_model": vehicle_model,
        "pack_capacity_kwh": pack_capacity_kwh,
        "battery_age_days": battery_age_days,
        "cycle_count": cycle_count,
        "climate_zone": climate_zone,
        "avg_daily_distance_km": avg_daily_distance_km,
        "avg_charging_power_kw": avg_charging_power_kw,
        "fast_charge_ratio": fast_charge_ratio,
        "avg_depth_of_discharge_pct": avg_depth_of_discharge_pct,
        "avg_state_of_charge_pct": avg_state_of_charge_pct,
        "charge_cycles_per_month": charge_cycles_per_month,
        "total_energy_throughput_kwh": total_energy_throughput_kwh,
        "avg_ambient_temp_c": avg_ambient_temp_c,
        "humidity_pct": humidity_pct,
        "altitude_m": altitude_m,
        "internal_resistance_mohm": internal_resistance_mohm,
        "voltage_avg_v": voltage_avg_v,
        "current_avg_a": current_avg_a,
        "charge_time_avg_min": charge_time_avg_min,
        "peak_temp_during_fast_charge_c": peak_temp_during_fast_charge_c,
        "capacity_fade_pct": capacity_fade_pct,
        "service_count": service_count,
        "last_service_date": last_service_date,
        "bms_firmware_version": bms_firmware_version,
        "recall_flag": recall_flag,
    }])

    prediction_failure_risk = model_failure_risk.predict(X)

    return float(prediction_failure_risk[0])
