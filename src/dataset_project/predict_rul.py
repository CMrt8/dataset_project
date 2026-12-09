from pathlib import Path

import joblib
import pandas as pd


MODEL_PATH = (
    Path(__file__)
    .resolve()
    .parents[2]
    / "models"
    / "hgb_rul_model.joblib"
)


model = joblib.load(MODEL_PATH)


def predict_rul(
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
    recall_flag,
    days_since_service,
    never_serviced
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
        "peak_temp_during_fast_charge_c":
            peak_temp_during_fast_charge_c,
        "service_count": service_count,
        "bms_firmware_version": bms_firmware_version,
        "recall_flag": recall_flag,
        "days_since_service": days_since_service,
        "never_serviced": never_serviced
    }])

    prediction = model.predict(X)

    return float(prediction[0])


if __name__ == "__main__":

    result = predict_rul(
        chemistry="LMO",
        manufacturer="CellTech",
        vehicle_model="SUV-E5",
        pack_capacity_kwh=75,
        battery_age_days=3000,
        cycle_count=4000,
        climate_zone="temperate",
        avg_daily_distance_km=40,
        avg_charging_power_kw=50,
        fast_charge_ratio=0.3,
        avg_depth_of_discharge_pct=70,
        avg_state_of_charge_pct=65,
        charge_cycles_per_month=20,
        total_energy_throughput_kwh=100000,
        avg_ambient_temp_c=22,
        humidity_pct=60,
        altitude_m=200,
        internal_resistance_mohm=30,
        voltage_avg_v=370,
        current_avg_a=140,
        charge_time_avg_min=90,
        peak_temp_during_fast_charge_c=30,
        service_count=2,
        bms_firmware_version="BMS_v3.0",
        recall_flag=0,
        days_since_service=300,
        never_serviced=0
    )

    print(f"Predicted RUL: {result:.0f} cycles")
