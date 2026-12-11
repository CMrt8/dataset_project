"""Outils partagés par les scripts d'exploration du rapport.

Chaque script écrit ses chiffres dans reports/results/<nom>.md (texte brut
markdown) et ses graphiques dans reports/figures/. Le rapport
reports/dataset_report.md ne cite que des chiffres produits par ces scripts.

Lancer depuis la racine du repo :
    uv run python reports/scripts/01_structure_qualite.py
"""

from __future__ import annotations

import io
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "raw_data" / "ev_battery_health.csv"
FIG_DIR = ROOT / "reports" / "figures"
RES_DIR = ROOT / "reports" / "results"
FIG_DIR.mkdir(parents=True, exist_ok=True)
RES_DIR.mkdir(parents=True, exist_ok=True)

DATES = ["manufacture_date", "observation_date", "last_service_date"]
TARGETS = [
    "state_of_health_pct",
    "remaining_useful_life_cycles",
    "degradation_category",
    "failure_risk_label",
]
IDS = ["battery_id", "observation_id"]
CONST_BY_BATTERY = [
    "chemistry", "manufacturer", "vehicle_model",
    "pack_capacity_kwh", "manufacture_date", "climate_zone",
]
# Les 8 champs saisis dans le front Streamlit / l'API.
USER_FIELDS = [
    "chemistry", "pack_capacity_kwh", "cycle_count", "battery_age_days",
    "total_energy_throughput_kwh", "avg_ambient_temp_c",
    "avg_depth_of_discharge_pct", "fast_charge_ratio",
]
CHEM_ORDER = ["LFP", "NMC", "NCA", "LMO"]
CLIMATE_ORDER = ["cold", "temperate", "mixed", "tropical_humid", "hot_arid"]
DEG_ORDER = ["Normal", "Accelerated", "Critical"]
RISK_ORDER = ["Low", "Medium", "High"]

# Palette sobre et cohérente pour tous les graphiques.
PALETTE = ["#2b6cb0", "#dd6b20", "#2f855a", "#c53030", "#6b46c1", "#718096"]
CHEM_COLORS = dict(zip(CHEM_ORDER, PALETTE))
SEED = 42


def load(fill_constants: bool = False) -> pd.DataFrame:
    """Charge le CSV brut, dates converties.

    fill_constants=True reconstitue les 6 colonnes constantes par batterie
    (valeur manquante retrouvée sur une autre ligne de la même batterie).
    """
    if not DATA.exists():
        sys.exit(f"Fichier introuvable : {DATA}")
    df = pd.read_csv(DATA, parse_dates=DATES)
    if fill_constants:
        for col in CONST_BY_BATTERY:
            df[col] = df.groupby("battery_id")[col].transform(lambda s: s.ffill().bfill())
    return df


def setup_plot_style() -> None:
    plt.rcParams.update({
        "figure.dpi": 110,
        "savefig.dpi": 130,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.alpha": 0.25,
        "axes.titlesize": 11,
        "axes.labelsize": 10,
        "font.size": 9,
        "axes.prop_cycle": matplotlib.cycler(color=PALETTE),
    })


def savefig(fig, name: str) -> None:
    path = FIG_DIR / name
    fig.tight_layout()
    fig.savefig(path, bbox_inches="tight")
    plt.close(fig)
    print(f"[figure] {path.relative_to(ROOT)}")


class Report:
    """Accumule du texte markdown, l'affiche et l'écrit dans reports/results/."""

    def __init__(self, name: str):
        self.name = name
        self.buf = io.StringIO()

    def h(self, title: str, level: int = 2) -> None:
        self.p(f"\n{'#' * level} {title}\n")

    def p(self, text: str = "") -> None:
        print(text)
        self.buf.write(text + "\n")

    def table(self, df: pd.DataFrame | pd.Series, floatfmt: str = ".3g", index: bool = True) -> None:
        self.p(to_markdown(df, floatfmt=floatfmt, index=index))
        self.p()

    def save(self) -> None:
        path = RES_DIR / f"{self.name}.md"
        path.write_text(self.buf.getvalue(), encoding="utf-8")
        print(f"[résultats] {path.relative_to(ROOT)}")


def _fmt(v, floatfmt: str) -> str:
    if isinstance(v, (float, np.floating)):
        if np.isnan(v):
            return ""
        return format(v, floatfmt)
    return str(v)


def to_markdown(df: pd.DataFrame | pd.Series, floatfmt: str = ".3g", index: bool = True) -> str:
    """Tableau markdown sans dépendance à tabulate."""
    if isinstance(df, pd.Series):
        df = df.to_frame()
    cols = [str(c) for c in df.columns]
    rows = [[_fmt(v, floatfmt) for v in r] for r in df.itertuples(index=False)]
    if index:
        name = df.index.name or ""
        cols = [str(name)] + cols
        rows = [[str(i)] + r for i, r in zip(df.index, rows)]
    lines = ["| " + " | ".join(cols) + " |", "|" + "|".join(["---"] * len(cols)) + "|"]
    lines += ["| " + " | ".join(r) + " |" for r in rows]
    return "\n".join(lines)


def pct(x: float, nd: int = 1) -> str:
    return f"{100 * x:.{nd}f} %"


def battery_slopes(df: pd.DataFrame, x: str, y: str = "state_of_health_pct", min_obs: int = 5) -> pd.Series:
    """Pente OLS de y en fonction de x pour chaque batterie (NaN si trop peu de points)."""
    d = df.dropna(subset=[x, y])

    def slope(g):
        if len(g) < min_obs or g[x].std() == 0:
            return np.nan
        return np.polyfit(g[x], g[y], 1)[0]

    return d.groupby("battery_id")[[x, y]].apply(slope)


def add_reference_fade(df: pd.DataFrame) -> pd.DataFrame:
    """Ajoute fade, fade_expected et excess (même modèle de référence que le script 04).

    fade_expected = a·cycles + b·√âge + c·√cycles + constante, ajusté par chimie.
    excess = fade / fade_expected, seulement là où fade_expected > 2 points.
    """
    from sklearn.linear_model import LinearRegression

    df = df.copy()
    df["age"] = df.battery_age_days.fillna((df.observation_date - df.manufacture_date).dt.days)
    df["fade"] = 100 - df.state_of_health_pct
    df["fade_expected"] = np.nan
    for ch in CHEM_ORDER:
        m = (df.chemistry == ch) & df.cycle_count.notna() & df.age.notna()
        g = df[m]
        X = np.c_[g.cycle_count, np.sqrt(g.age), np.sqrt(g.cycle_count)]
        df.loc[m, "fade_expected"] = LinearRegression().fit(X, g.fade).predict(X)
    df["excess"] = np.where(df.fade_expected > 2, df.fade / df.fade_expected, np.nan)
    return df
