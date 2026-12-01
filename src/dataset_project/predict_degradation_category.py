import joblib
import pandas as pd
from pathlib import Path

MODEL_PATH = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "models"
    / "degradation_model.joblib")

MAPPING_PATH = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "models"
    / "degradation_mapping.joblib")

model_degradation = joblib.load(MODEL_PATH)
mapping = joblib.load(MAPPING_PATH)

labels = {v: k for k, v in mapping.items()}


def predict_degradation_category(
    chemistry,
    manufacturer,
    vehicle_model,
    pack_capacity_kwh,
    battery_age_days,
    cycle_count,
    climate_zone,
    avg_daily_distance_km,
    avg_charging_power_kw,
    fast_charge_ratio,
    avg_depth_of_discharge_pct,
    avg_state_of_charge_pct,
    charge_cycles_per_month,
    total_energy_throughput_kwh,
    avg_ambient_temp_c,
    humidity_pct,
    altitude_m,
    internal_resistance_mohm,
    voltage_avg_v,
    current_avg_a,
    charge_time_avg_min,
    peak_temp_during_fast_charge_c,
    service_count,
    bms_firmware_version,
    recall_flag):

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
        "service_count": service_count,
        "bms_firmware_version": bms_firmware_version,
        "recall_flag": recall_flag}])

    prediction = model_degradation.predict(X)

    return labels[int(prediction[0])]
