"""API D.A.T.A.S.E.T. : prédiction de santé de batterie EV.

Contrat partagé avec le front : frontend/src/api/types.ts.

    GET  /                -> message de vie
    GET  /health          -> état de l'API et de chaque modèle
    POST /predict         -> un profil de batterie, quatre prédictions
    POST /predict/batch   -> plusieurs profils (courbe de dégradation du front)
    GET  /predict         -> ancienne route du Streamlit (RUL seul), conservée

Lancement local :
    uv run uvicorn api.fast:app --reload
"""

from contextlib import asynccontextmanager
from typing import Literal, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from dataset_project.predict_all import models_status, predict_all


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Charge les modèles au démarrage : la première requête n'attend pas
    # le téléchargement depuis le bucket.
    app.state.models = models_status()
    yield


app = FastAPI(title="D.A.T.A.S.E.T. API", lifespan=lifespan)

# Le front est servi depuis un autre domaine : le navigateur exige CORS.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class PredictionInput(BaseModel):
    """Profil de batterie. Noms identiques aux colonnes du dataset Kaggle.

    Les cinq premiers champs sont obligatoires. Toute autre colonne du dataset
    peut être ajoutée (ex. ``manufacturer``, ``climate_zone``) : elle sera
    transmise aux modèles qui l'utilisent.
    """

    model_config = ConfigDict(extra="allow")

    chemistry: Literal["LFP", "NMC", "NCA", "LMO"]
    cycle_count: float = Field(ge=0)
    battery_age_days: float = Field(ge=0)
    total_energy_throughput_kwh: float = Field(ge=0)
    pack_capacity_kwh: float = Field(gt=0)
    avg_ambient_temp_c: Optional[float] = None
    avg_depth_of_discharge_pct: Optional[float] = Field(default=None, ge=0, le=100)
    fast_charge_ratio: Optional[float] = Field(default=None, ge=0, le=1)


class PredictionResponse(BaseModel):
    soh_pct: Optional[float] = None
    rul_cycles: Optional[int] = None
    degradation_category: Optional[Literal["Normal", "Accelerated", "Critical"]] = None
    failure_risk: Optional[Literal["Low", "Medium", "High"]] = None
    unavailable: list[str] = []


class BatchInput(BaseModel):
    items: list[PredictionInput]


class BatchResponse(BaseModel):
    predictions: list[PredictionResponse]


def _profile(item: PredictionInput) -> dict:
    return item.model_dump(exclude_none=True)


@app.get("/")
def root():
    return {"message": "API is running"}


@app.get("/health")
def health():
    models = models_status()
    return {"status": "ok", "model": "hgb-soh-v1", "models": models}


@app.post("/predict", response_model=PredictionResponse)
def predict(item: PredictionInput):
    return predict_all(_profile(item))


@app.post("/predict/batch", response_model=BatchResponse)
def predict_batch(batch: BatchInput):
    return {"predictions": [predict_all(_profile(item)) for item in batch.items]}


@app.get("/predict")
def predict_rul_legacy(
    battery_age_days: int,
    cycle_count: int,
    avg_daily_distance_km: float,
    fast_charge_ratio: float,
    avg_ambient_temp_c: float,
):
    """Route du Streamlit de Corentin : même paramètres, même réponse qu'avant."""
    result = predict_all({
        "battery_age_days": battery_age_days,
        "cycle_count": cycle_count,
        "avg_daily_distance_km": avg_daily_distance_km,
        "fast_charge_ratio": fast_charge_ratio,
        "avg_ambient_temp_c": avg_ambient_temp_c,
    })
    return {"predicted_rul": result["rul_cycles"]}
