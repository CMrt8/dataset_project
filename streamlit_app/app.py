"""Front Streamlit D.A.T.A.S.E.T. : profil de batterie -> quatre prédictions.

Appelle POST /predict de l'API (contrat : frontend/src/api/types.ts).
L'URL de l'API se règle dans .streamlit/secrets.toml (API_URL = "..."), ou
avec la variable d'environnement API_URL (cas de Cloud Run) ; à défaut,
l'API en ligne sur Cloud Run est utilisée.

Lancement local :
    uv run streamlit run streamlit_app/app.py
"""

import os

import requests
import streamlit as st

DEFAULT_API_URL = "https://datasett-api-744291448867.europe-west1.run.app"


def api_url() -> str:
    try:
        return st.secrets["API_URL"].rstrip("/")
    except Exception:  # pas de secrets.toml ou pas de clé API_URL
        return os.environ.get("API_URL", DEFAULT_API_URL).rstrip("/")


st.set_page_config(page_title="Battery Health", page_icon="🔋", layout="wide")
st.title("Dataset project : Battery_Health")
st.write("Predict the health of an EV battery: State of Health, Remaining Useful Life, "
         "degradation category and failure risk.")

# --- Profil de la batterie (noms identiques aux colonnes du dataset) ---
left, right = st.columns(2)
with left:
    st.subheader("Battery")
    chemistry = st.selectbox("Chemistry", ["NMC", "LFP", "NCA", "LMO"])
    pack_capacity_kwh = st.slider("Pack capacity (kWh)", 30, 120, 75)
    cycle_count = st.slider("Cycle count", 0, 3000, 500, step=10)
    battery_age_days = st.slider("Battery age (days)", 0, 2200, 700, step=10)
    total_energy_throughput_kwh = st.slider("Total energy throughput (kWh)", 0, 200_000, 28_000, step=500)
with right:
    st.subheader("Usage")
    avg_ambient_temp_c = st.slider("Ambient temperature (°C)", -10, 45, 22)
    avg_depth_of_discharge_pct = st.slider("Depth of discharge (%)", 20, 100, 65)
    fast_charge_ratio = st.slider("Fast charge ratio", 0.0, 1.0, 0.3, step=0.01)

profile = {
    "chemistry": chemistry,
    "cycle_count": cycle_count,
    "battery_age_days": battery_age_days,
    "total_energy_throughput_kwh": total_energy_throughput_kwh,
    "pack_capacity_kwh": pack_capacity_kwh,
    "avg_ambient_temp_c": avg_ambient_temp_c,
    "avg_depth_of_discharge_pct": avg_depth_of_discharge_pct,
    "fast_charge_ratio": fast_charge_ratio,
}

if st.button("Predict", type="primary"):
    try:
        with st.spinner("Calling the API…"):
            response = requests.post(f"{api_url()}/predict", json=profile, timeout=60)
    except requests.RequestException as exc:
        st.error(f"API unreachable ({api_url()}): {exc}")
        st.stop()

    if response.status_code != 200:
        st.error(f"API error {response.status_code}: {response.text}")
        st.stop()

    result = response.json()

    def show(value, suffix=""):
        return "Unavailable" if value is None else f"{value}{suffix}"

    col1, col2, col3, col4 = st.columns(4)
    col1.metric("State of Health", show(result.get("soh_pct"), " %"))
    col2.metric("Remaining Useful Life", show(result.get("rul_cycles"), " cycles"))
    col3.metric("Degradation", show(result.get("degradation_category")))
    col4.metric("Failure risk", show(result.get("failure_risk")))

    if result.get("unavailable"):
        st.caption("Model not available yet: " + ", ".join(result["unavailable"]))

st.caption(f"API: {api_url()}")
