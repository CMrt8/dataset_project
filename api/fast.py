"""API D.A.T.A.S.E.T. : prédiction de santé de batterie EV.

Contrat partagé avec le front : frontend/src/api/types.ts.

    GET  /                -> message de vie
    GET  /health          -> état de l'API et de chaque modèle
    POST /predict         -> un profil de batterie, quatre prédictions
    POST /predict/batch   -> plusieurs profils (courbe de dégradation du front)
    POST /predict/replacement -> un profil + km/jour : date de remplacement (SOH < 80 %)
    GET  /predict         -> ancienne route du Streamlit (RUL seul), conservée
    GET  /argus/groups?oem=...  -> groupes ARGUS d'une référence OEM de pack (sans prix)
    GET  /argus/quote/{code}    -> prix d'annonce indicatif d'un groupe (médiane, Q1, Q3)

Lancement local :
    uv run uvicorn api.fast:app --reload
"""

from contextlib import asynccontextmanager
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from api import argus
from dataset_project.predict_all import models_status, predict_all, predict_soh
from dataset_project.predict_replacement import EMPTY as REPLACEMENT_EMPTY, predict_replacement_for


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


class ReplacementInput(PredictionInput):
    """Profil de batterie plus le kilométrage quotidien (colonne ``avg_daily_distance_km``)."""

    avg_daily_distance_km: float = Field(ge=0)


class ReplacementPoint(BaseModel):
    month: int
    soh: float
    soh_low: float
    soh_high: float
    extrapolated: bool


class ReplacementResponse(BaseModel):
    """Date de remplacement (SOH sous 80 %). Même forme quel que soit le statut."""

    status: Literal["reached", "not_reached", "already_below", "insufficient_data", "unavailable"]
    soh_pct: Optional[float] = None
    months: Optional[int] = None
    months_early: Optional[int] = None
    months_late: Optional[int] = None
    date: Optional[str] = None
    date_early: Optional[str] = None
    date_late: Optional[str] = None
    max_month: Optional[int] = None
    data_limit_years: Optional[float] = None
    message: str = ""
    warning: Optional[str] = None
    curve: list[ReplacementPoint] = []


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


@app.post("/predict/replacement", response_model=ReplacementResponse)
def predict_replacement_route(item: ReplacementInput):
    """Part du SOH prédit par le modèle SOH, puis projette la perte le long de l'usage (modèle de Raphaël)."""
    profile = _profile(item)
    try:
        soh_now = predict_soh(profile)
    except Exception as exc:  # modèle SOH absent : pas de point de départ
        return {**REPLACEMENT_EMPTY, "status": "unavailable", "message": f"Modèle SOH indisponible : {type(exc).__name__}"}
    try:
        return predict_replacement_for(profile, soh_now)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # fichiers absents du bucket, version incompatible...
        return {**REPLACEMENT_EMPTY, "soh_pct": soh_now, "status": "unavailable", "message": f"Modèle de remplacement indisponible : {type(exc).__name__}"}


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


@app.get("/argus/groups")
def argus_groups(oem: str):
    """Groupes ARGUS correspondant à une référence OEM. Le front fait choisir s'il y en a plusieurs."""
    return {"groups": argus.find_groups(oem)}


@app.get("/argus/quote/{code}")
def argus_quote(code: str):
    """Prix indicatif d'un groupe confirmé : agrégats seuls, jamais l'export source."""
    return argus.quote_recent(code)
