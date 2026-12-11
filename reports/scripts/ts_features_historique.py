"""Backtest : l'historique d'une batterie, donné comme features à un modèle entraîné, améliore-t-il
la date de remplacement (mois avant le passage du SOH sous 80 %) ?

Complète ts_backtest_historique*.py, où l'historique n'était exploité qu'à la main (ancrage, pente propre).
Ici on laisse un HistGradientBoosting apprendre quoi faire de l'historique.

Pour chaque batterie et chaque taille d'historique n, l'ancre est le n-ième relevé ; la cible est le nombre de
mois entre l'ancre et le premier passage sous 80 % (interpolé entre deux relevés). Seules les batteries vues
franchir le seuil après l'ancre comptent.

  C   prod : SOH de l'ancre + pente de la chimie (replacement_models_v3), usage courant projeté
  A   HGB sur les champs courants de l'ancre (ceux de l'API + SOH mesuré)
  B   A + features d'historique (pente propre, dispersion, résidu à la chimie, moyennes d'usage, ...)
  A+/B+ : idem avec la résistance interne (mesurable, exclue du modèle SOH)
Validation croisée en 5 groupes par battery_id. Usage : uv run python reports/scripts/ts_features_historique.py CSV MODELS_DIR
"""
import sys, warnings, joblib, numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import GroupKFold
warnings.filterwarnings("ignore")
csv, models_dir = sys.argv[1], sys.argv[2]
DPM = 30.4375; THR = 80.0; MAXM = 70
models = joblib.load(f"{models_dir}/replacement_models_v3.joblib")

df = pd.read_csv(csv).dropna(subset=["chemistry", "battery_age_days", "avg_daily_distance_km", "state_of_health_pct"])
df["total_km"] = df.avg_daily_distance_km * df.battery_age_days
df = df.sort_values(["battery_id", "battery_age_days"])
df = df[~df.duplicated(["battery_id", "battery_age_days"])]
df["P"] = [float(models[c].coef_ @ [k, a] + models[c].intercept_) for c, k, a in zip(df.chemistry, df.total_km, df.battery_age_days)]

CUR = ["battery_age_days", "cycle_count", "avg_daily_distance_km", "avg_charging_power_kw", "fast_charge_ratio",
       "avg_depth_of_discharge_pct", "avg_ambient_temp_c", "pack_capacity_kwh"]
USAGE_HIST = ["fast_charge_ratio", "avg_daily_distance_km", "avg_depth_of_discharge_pct", "internal_resistance_mohm"]
CHEMS = sorted(df.chemistry.unique())

def months_to_threshold(S, age, j):
    """Mois entre le relevé j et le premier passage sous THR après j, interpolé ; None si jamais vu."""
    for k in range(j + 1, len(S)):
        if S[k] <= THR:
            s0, s1 = S[k - 1], S[k]
            frac = (s0 - THR) / (s0 - s1) if s0 != s1 else 1.0
            a_cross = age[k - 1] + frac * (age[k] - age[k - 1])
            return (a_cross - age[j]) / DPM
    return None

def prod_months(chem, S_last, kmpm, age_days):
    m = models[chem]; coef_km, coef_age = m.coef_
    slope = coef_km * kmpm + coef_age * DPM           # points de SOH par mois
    if slope >= 0: return MAXM
    return min((THR - S_last) / slope, MAXM)

rows = []
for bid, g in df.groupby("battery_id", sort=False):
    S = g.state_of_health_pct.to_numpy(); P = g.P.to_numpy(); age = g.battery_age_days.to_numpy()
    resid = S - P; chem = g.chemistry.iloc[0]
    for n in (1, 3, 5, 8):
        if len(g) < n + 1: continue
        j = n - 1
        if S[j] <= THR: continue
        y = months_to_threshold(S, age, j)
        if y is None: continue
        r = dict(battery_id=bid, n=n, y=y, chem=chem, soh=S[j])
        r.update({c: g[c].iloc[j] for c in CUR + ["internal_resistance_mohm"]})
        r["prod"] = prod_months(chem, S[j], g.avg_daily_distance_km.iloc[j] * DPM, age[j])
        # historique = relevés 0..j
        Sh, ah, rh = S[:n], age[:n], resid[:n]
        r["h_n"] = n; r["h_span_m"] = (ah[-1] - ah[0]) / DPM
        r["h_soh_mean"] = Sh.mean(); r["h_soh_sd"] = Sh.std() if n > 1 else np.nan
        r["h_last_minus_mean"] = Sh[-1] - Sh.mean()
        r["h_resid_mean"] = rh.mean(); r["h_resid_last"] = rh[-1]
        if n > 1 and ah[-1] > ah[0]:
            r["h_slope_pm"] = np.polyfit(ah / DPM, Sh, 1)[0]
            r["h_resid_slope_pm"] = np.polyfit(ah / DPM, rh, 1)[0]
            r["h_delta_last_pm"] = (Sh[-1] - Sh[-2]) / max((ah[-1] - ah[-2]) / DPM, 0.5)
        else:
            r["h_slope_pm"] = r["h_resid_slope_pm"] = r["h_delta_last_pm"] = np.nan
        r["h_soh_last3"] = Sh[-3:].mean()
        r["h_soh_min"] = Sh.min()
        for c in USAGE_HIST:
            r[f"h_{c}_mean"] = g[c].iloc[:n].mean()
        rows.append(r)
R = pd.DataFrame(rows)
for c in CHEMS: R[f"chem_{c}"] = (R.chem == c).astype(float)
CHEM_COLS = [f"chem_{c}" for c in CHEMS]
HIST = [c for c in R.columns if c.startswith("h_") and not c.endswith("internal_resistance_mohm_mean")]
SETS = {
    "A courant": ["soh"] + CUR + CHEM_COLS,
    "B courant+historique": ["soh"] + CUR + CHEM_COLS + HIST,
    "A+ (résistance interne)": ["soh", "internal_resistance_mohm"] + CUR + CHEM_COLS,
    "B+ (résistance interne)": ["soh", "internal_resistance_mohm"] + CUR + CHEM_COLS + HIST + ["h_internal_resistance_mohm_mean"],
}
print(f"{len(R)} lignes (batterie × n), {R.battery_id.nunique()} batteries vues franchir 80 %")
print("Cible (mois) :", R.y.describe().round(1).to_dict())

gkf = GroupKFold(n_splits=5)
preds = {k: np.zeros(len(R)) for k in SETS}
for tr, te in gkf.split(R, R.y, R.battery_id):
    for k, cols in SETS.items():
        m = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, loss="absolute_error", random_state=0)
        m.fit(R.iloc[tr][cols], R.y.iloc[tr])
        preds[k][te] = m.predict(R.iloc[te][cols])
for k in SETS: R[k] = preds[k]
R["médiane"] = R.y.median()
cols = ["prod", "médiane"] + list(SETS)

def mae(g): return pd.Series({c: (g[c] - g.y).abs().mean() for c in cols} | {"N": len(g)})
def bias(g): return pd.Series({c: (g[c] - g.y).mean() for c in cols} | {"N": len(g)})
pd.set_option("display.width", 200)
print("\nMAE en mois, par taille d'historique n :")
print(R.groupby("n").apply(mae, include_groups=False).round(2).to_string())
print("\nBiais (prédit − vrai), en mois :")
print(R.groupby("n").apply(bias, include_groups=False).round(2).to_string())
print("\nMAE par horizon vrai (mois), n = 5 :")
R5 = R[R.n == 5].assign(hb=lambda d: pd.cut(d.y, [0, 6, 12, 24, 48, 999], labels=["0-6", "6-12", "12-24", "24-48", "48+"]))
print(R5.groupby("hb", observed=True).apply(mae, include_groups=False).round(2).to_string())

# Importance par permutation du modèle B sur le dernier pli, pour voir ce que l'historique sert
from sklearn.inspection import permutation_importance
cols_b = SETS["B courant+historique"]
m = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, loss="absolute_error", random_state=0).fit(R.iloc[tr][cols_b], R.y.iloc[tr])
imp = permutation_importance(m, R.iloc[te][cols_b], R.y.iloc[te], n_repeats=5, random_state=0, scoring="neg_mean_absolute_error")
print("\nImportance par permutation (B, dernier pli, gain de MAE en mois) :")
print(pd.Series(imp.importances_mean, index=cols_b).sort_values(ascending=False).head(12).round(2).to_string())
