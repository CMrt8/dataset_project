import streamlit as st
import requests

st.title(
    "Dataset project : Battery_Health"
)

st.write(
    "Predict Remaining Useful Life (RUL) of an EV battery"
)

battery_age_days = st.slider(
    "Battery Age (days)",
    min_value=0,
    max_value=5000,
    value=1500
)

cycle_count = st.slider(
    "Cycle Count",
    min_value=0,
    max_value=6000,
    value=1000
)

avg_daily_distance_km = st.slider(
    "Daily Distance (km)",
    min_value=0,
    max_value=300,
    value=50
)

fast_charge_ratio = st.slider(
    "Fast Charge Ratio",
    min_value=0.0,
    max_value=1.0,
    value=0.3
)

avg_ambient_temp_c = st.slider(
    "Ambient Temperature",
    min_value=-20,
    max_value=60,
    value=20
)

if st.button(
    "Predict RUL"
):

    API_URL = st.secrets["API_URL"]

    response = requests.get(
        f"{API_URL}/predict",
        params={
            "battery_age_days": battery_age_days,
            "cycle_count": cycle_count,
            "avg_daily_distance_km": avg_daily_distance_km,
            "fast_charge_ratio": fast_charge_ratio,
            "avg_ambient_temp_c": avg_ambient_temp_c
        }
    )

    prediction = response.json()

    st.metric(
        "Predicted Remaining Useful Life",
        f"{prediction['predicted_rul']:.0f} cycles"
    )
