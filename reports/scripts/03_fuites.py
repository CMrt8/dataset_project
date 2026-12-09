"""Piste 3 : fuites de la cible, colonnes dérivées et redondances.

uv run python reports/scripts/03_fuites.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import balanced_accuracy_score, r2_score
from sklearn.model_selection import GroupKFold

from common import (CHEM_ORDER, DATA, IDS, TARGETS, Report, load, pct, savefig,
                    setup_plot_style)

setup_plot_style()
R = Report("03_fuites")
df = load(fill_constants=True)
raw = pd.read_csv(DATA, dtype=str)
df["age_days_from_dates"] = (df.observation_date - df.manufacture_date).dt.days
df["days_since_service"] = (df.observation_date - df.last_service_date).dt.days

# masque des valeurs injectées (cf. script 01) pour mesurer les formules sur des données propres
OUT_COLS = ["avg_charging_power_kw", "avg_ambient_temp_c", "internal_resistance_mohm",
            "current_avg_a", "charge_time_avg_min", "peak_temp_during_fast_charge_c"]
for c in OUT_COLS:
    inj = raw[c].fillna("").str.extract(r"\.(\d+)$")[0].str.len().fillna(0).gt(3)
    df[c + "_clean"] = df[c].where(~inj)

# ------------------------------------------------------------ pouvoir prédictif d'une colonne seule
R.h("Pouvoir prédictif de chaque colonne seule (validation croisée groupée par batterie)")
R.p("Gradient boosting (HistGradientBoosting, 100 itérations) entraîné sur UNE seule colonne, "
    "GroupKFold à 3 plis par `battery_id`. R² pour SOH et RUL, balanced accuracy pour les classes "
    "(hasard = 0,333).")
cand = [c for c in df.columns if c not in IDS + TARGETS and not c.endswith("_clean")
        and c not in ("manufacture_date", "observation_date", "last_service_date")]
cat_cols = df[cand].select_dtypes(exclude="number").columns.tolist()
gkf = GroupKFold(n_splits=3)
splits = list(gkf.split(df, groups=df.battery_id))


def single_score(col: str, target: str) -> float:
    x = df[[col]].copy()
    if col in cat_cols:
        x[col] = x[col].astype("category").cat.codes.replace(-1, np.nan)
    y = df[target]
    preds = np.empty(len(df), dtype=object if y.dtype == object or str(y.dtype) == "str" else float)
    for tr, te in splits:
        if target in ("state_of_health_pct", "remaining_useful_life_cycles"):
            m = HistGradientBoostingRegressor(max_iter=100, random_state=0)
        else:
            m = HistGradientBoostingClassifier(max_iter=100, random_state=0)
        m.fit(x.iloc[tr], y.iloc[tr])
        preds[te] = m.predict(x.iloc[te])
    if target in ("state_of_health_pct", "remaining_useful_life_cycles"):
        return r2_score(y, preds.astype(float))
    return balanced_accuracy_score(y, preds)


rows = []
for c in cand:
    rows.append({"colonne": c, **{t: single_score(c, t) for t in TARGETS}})
single = pd.DataFrame(rows).set_index("colonne").sort_values("state_of_health_pct", ascending=False)
single.columns = ["R²_SOH", "R²_RUL", "BA_dégradation", "BA_risque"]
R.table(single, floatfmt=".3f")
single.to_csv(__import__("common").RES_DIR / "03_score_colonne_seule.csv")

# Pouvoir prédictif d'une cible pour une autre
R.p("Une cible pour en prédire une autre (même protocole) :")
tmp = df.copy()
for src in TARGETS:
    if tmp[src].dtype == object or str(tmp[src].dtype) == "str":
        tmp[src + "_code"] = tmp[src].astype("category").cat.codes
cross = {}
for src in TARGETS:
    col = src + "_code" if src + "_code" in tmp else src
    df[col] = tmp[col]
    cross[src] = {t: (np.nan if src == t else single_score(col, t)) for t in TARGETS}
cross = pd.DataFrame(cross).T
cross.columns = ["R²_SOH", "R²_RUL", "BA_dégradation", "BA_risque"]
R.table(cross, floatfmt=".3f")

# ------------------------------------------------------------ formules exactes
R.h("Colonnes calculées à partir des cibles")
err = (df.capacity_fade_pct - (100 - df.state_of_health_pct)).abs()
R.p(f"- `capacity_fade_pct` = 100 − SOH : écart absolu max {err.max():.2e} sur {err.notna().sum()} lignes "
    f"→ **copie exacte de la cible**.")

R.h("internal_resistance_mohm", 3)
d = df.dropna(subset=["internal_resistance_mohm_clean", "chemistry"]).copy()
d["fade"] = 100 - d.state_of_health_pct
rows = []
for ch in CHEM_ORDER:
    g = d[d.chemistry == ch]
    X = g[["fade"]].values
    y = np.log(g.internal_resistance_mohm_clean)
    lr = LinearRegression().fit(X, y)
    res = y - lr.predict(X)
    rows.append({"chimie": ch, "R0_mΩ (SOH=100)": np.exp(lr.intercept_), "hausse_%_par_point_de_fade": 100 * (np.exp(lr.coef_[0]) - 1),
                 "R²_log": lr.score(X, y), "bruit_multiplicatif_écart-type_%": 100 * res.std()})
R.p("Modèle log(IR) = a_chimie + b_chimie × (100 − SOH), sur les valeurs non injectées :")
R.table(pd.DataFrame(rows).set_index("chimie"), floatfmt=".3f")
# variance expliquée par SOH vs par le reste
num_others = ["cycle_count", "battery_age_days", "avg_ambient_temp_c_clean", "fast_charge_ratio",
              "avg_depth_of_discharge_pct", "pack_capacity_kwh"]
dd = d.dropna(subset=num_others)
y = np.log(dd.internal_resistance_mohm_clean)
Xc = pd.get_dummies(dd.chemistry, drop_first=True).astype(float)
X1 = pd.concat([Xc, dd[["fade"]], Xc.mul(dd.fade, axis=0).add_suffix("_x_fade")], axis=1)
X2 = pd.concat([X1, dd[num_others]], axis=1)
r1 = LinearRegression().fit(X1, y).score(X1, y)
r2 = LinearRegression().fit(X2, y).score(X2, y)
R.p(f"- R² de log(IR) avec chimie × SOH : {r1:.3f} ; en ajoutant cycles, âge, température, charge rapide, "
    f"DoD, capacité : {r2:.3f} (+{r2 - r1:.3f}) → l'IR ne contient presque rien d'autre que le SOH.")
# Peut-on retrouver le SOH à partir de l'IR ?
X = pd.concat([pd.get_dummies(d.chemistry).astype(float), np.log(d.internal_resistance_mohm_clean)], axis=1)
X.columns = X.columns.astype(str)
lr = LinearRegression().fit(X, d.state_of_health_pct)
pred = lr.predict(X)
R.p(f"- SOH reconstruit par régression linéaire sur chimie + log(IR) (valeurs non injectées) : "
    f"R² {r2_score(d.state_of_health_pct, pred):.3f}, MAE {np.abs(d.state_of_health_pct - pred).mean():.2f} pt")

R.h("Les autres cibles", 3)
R.p("- `degradation_category` : 98,5 % = seuillage du SOH (cf. script 02).")
R.p("- `failure_risk_label` : 95 % reproduit par deux seuils sur le SOH (cf. script 02).")
R.p("- `remaining_useful_life_cycles` : fonction bruitée de la durée de vie propre à la batterie et des cycles.")
R.p("→ Les quatre cibles dérivent toutes du même état latent de dégradation. Utiliser une cible comme "
    "feature d'une autre est une fuite, sauf à passer par une **prédiction** de cette cible (empilement).")

# ------------------------------------------------------------ redondances entre features
R.h("Colonnes redondantes entre elles (formules du générateur)")
d = df.dropna(subset=["total_energy_throughput_kwh", "cycle_count", "pack_capacity_kwh"])
ratio = d.total_energy_throughput_kwh / (d.cycle_count * d.pack_capacity_kwh)
ks = stats.kstest((ratio - 0.85) / 0.15, "uniform")
R.p(f"- `total_energy_throughput_kwh` / (cycle_count × pack_capacity_kwh) : min {ratio.min():.4f}, "
    f"max {ratio.max():.4f}, moyenne {ratio.mean():.4f}, écart-type {ratio.std():.4f}. "
    f"Test KS contre une loi uniforme sur [0,85 ; 1,00] : statistique {ks.statistic:.4f} "
    f"→ **énergie = cycles × capacité × U(0,85 ; 1,00)**.")
R.p(f"  Corrélation énergie vs cycles × capacité : {np.corrcoef(d.total_energy_throughput_kwh, d.cycle_count * d.pack_capacity_kwh)[0, 1]:.4f}")

d = df.dropna(subset=["charge_time_avg_min_clean", "pack_capacity_kwh", "avg_depth_of_discharge_pct",
                      "avg_charging_power_kw_clean"])
theo = d.pack_capacity_kwh * d.avg_depth_of_discharge_pct / 100 / d.avg_charging_power_kw_clean * 60
q = d.charge_time_avg_min_clean / theo
R.p(f"- `charge_time_avg_min` / (capacité × DoD / puissance × 60) : médiane {q.median():.4f}, "
    f"écart-type {q.std():.4f} ; corrélation des logs {np.corrcoef(np.log(d.charge_time_avg_min_clean), np.log(theo))[0, 1]:.4f} "
    f"→ **temps de charge = énergie rechargée / puissance**, bruit ±{100 * q.std():.0f} %.")

d = df.dropna(subset=["peak_temp_during_fast_charge_c_clean", "avg_ambient_temp_c_clean", "fast_charge_ratio",
                      "avg_charging_power_kw_clean"])
X = d[["avg_ambient_temp_c_clean", "fast_charge_ratio"]]
lr = LinearRegression().fit(X, d.peak_temp_during_fast_charge_c_clean)
res = d.peak_temp_during_fast_charge_c_clean - lr.predict(X)
R.p(f"- `peak_temp_during_fast_charge_c` ≈ {lr.intercept_:.2f} + {lr.coef_[0]:.3f} × ambiante + "
    f"{lr.coef_[1]:.2f} × fast_charge_ratio : R² {lr.score(X, d.peak_temp_during_fast_charge_c_clean):.3f}, "
    f"résidu écart-type {res.std():.2f} °C")
X = d[["avg_ambient_temp_c_clean", "fast_charge_ratio", "avg_charging_power_kw_clean"]]
lr2 = LinearRegression().fit(X, d.peak_temp_during_fast_charge_c_clean)
R.p(f"  avec la puissance de charge en plus : R² {lr2.score(X, d.peak_temp_during_fast_charge_c_clean):.3f}")

d = df.dropna(subset=["avg_charging_power_kw_clean", "fast_charge_ratio"])
R.p(f"- `avg_charging_power_kw` vs `fast_charge_ratio` : corrélation {np.corrcoef(d.avg_charging_power_kw_clean, d.fast_charge_ratio)[0, 1]:.3f}")

d = df.dropna(subset=["cycle_count", "battery_age_days", "charge_cycles_per_month", "avg_daily_distance_km"])
d = d[(d.cycle_count > 0) & (d.battery_age_days > 0)]
X = np.log(d[["battery_age_days", "charge_cycles_per_month", "avg_daily_distance_km"]])
lr = LinearRegression().fit(X, np.log(d.cycle_count))
R.p(f"- log(cycle_count) ~ log(âge) + log(charges/mois) + log(km/jour) : R² {lr.score(X, np.log(d.cycle_count)):.3f}, "
    f"coefficients {np.round(lr.coef_, 3).tolist()} (âge seul : "
    f"R² {LinearRegression().fit(X[['battery_age_days']], np.log(d.cycle_count)).score(X[['battery_age_days']], np.log(d.cycle_count)):.3f})")
R.p(f"- `age_days_from_dates` = `battery_age_days` sur 100 % des lignes où les deux existent (cf. script 01) : "
    f"redondance parfaite, utile seulement pour imputer.")
d = df.dropna(subset=["voltage_avg_v", "pack_capacity_kwh", "chemistry"])
X = pd.concat([pd.get_dummies(d.chemistry).astype(float), d[["pack_capacity_kwh"]]], axis=1)
X.columns = X.columns.astype(str)
R.p(f"- `voltage_avg_v` ~ chimie + capacité : R² {LinearRegression().fit(X, d.voltage_avg_v).score(X, d.voltage_avg_v):.3f} ; "
    f"corrélation avec le SOH {np.corrcoef(d.voltage_avg_v, d.state_of_health_pct)[0, 1]:.3f}")

# matrice de Spearman
num = ["pack_capacity_kwh", "battery_age_days", "cycle_count", "total_energy_throughput_kwh",
       "avg_daily_distance_km", "charge_cycles_per_month", "avg_charging_power_kw_clean", "fast_charge_ratio",
       "avg_depth_of_discharge_pct", "avg_state_of_charge_pct", "avg_ambient_temp_c_clean",
       "peak_temp_during_fast_charge_c_clean", "humidity_pct", "altitude_m", "voltage_avg_v", "current_avg_a_clean",
       "charge_time_avg_min_clean", "service_count", "recall_flag", "internal_resistance_mohm_clean",
       "capacity_fade_pct", "state_of_health_pct", "remaining_useful_life_cycles"]
corr = df[num].corr(method="spearman")
corr.index = corr.columns = [c.replace("_clean", "") for c in num]
pairs = (corr.where(np.triu(np.ones(corr.shape, dtype=bool), 1)).stack()
         .rename("spearman").reset_index().assign(abs=lambda x: x.spearman.abs())
         .sort_values("abs", ascending=False).query("abs >= 0.6").drop(columns="abs"))
R.p("\nPaires de colonnes avec |Spearman| ≥ 0,6 (valeurs injectées retirées) :")
R.table(pairs.set_index(["level_0", "level_1"]), floatfmt=".3f")

fig, ax = plt.subplots(figsize=(10, 8.5))
im = ax.imshow(corr.values, cmap="RdBu_r", vmin=-1, vmax=1)
ax.set_xticks(range(len(corr)), corr.columns, rotation=90, fontsize=7)
ax.set_yticks(range(len(corr)), corr.columns, fontsize=7)
ax.grid(False)
for i in range(len(corr)):
    for j in range(len(corr)):
        v = corr.values[i, j]
        if abs(v) >= 0.5 and i != j:
            ax.text(j, i, f"{v:.2f}", ha="center", va="center", fontsize=5.5,
                    color="white" if abs(v) > 0.75 else "black")
fig.colorbar(im, ax=ax, shrink=0.7, label="Spearman")
ax.set_title("Corrélations de Spearman (valeurs injectées retirées)")
savefig(fig, "03_correlations.png")

fig, axes = plt.subplots(1, 3, figsize=(13, 3.8))
s = df.dropna(subset=["internal_resistance_mohm_clean"]).sample(8000, random_state=0)
for ch in CHEM_ORDER:
    m = s.chemistry == ch
    axes[0].scatter(s.state_of_health_pct[m], s.internal_resistance_mohm_clean[m], s=3, alpha=0.4, label=ch)
axes[0].set_yscale("log")
axes[0].set_xlabel("state_of_health_pct")
axes[0].set_ylabel("internal_resistance_mohm (log)")
axes[0].set_title("IR = f(SOH, chimie) × bruit")
axes[0].legend(markerscale=4, fontsize=7)
axes[1].hist(ratio, bins=60, color="#2f855a")
axes[1].set_xlabel("énergie / (cycles × capacité)")
axes[1].set_title("Bruit uniforme U(0,85 ; 1,00)")
s2 = df.dropna(subset=["peak_temp_during_fast_charge_c_clean", "avg_ambient_temp_c_clean"]).sample(8000, random_state=0)
sc = axes[2].scatter(s2.avg_ambient_temp_c_clean, s2.peak_temp_during_fast_charge_c_clean, c=s2.fast_charge_ratio,
                     s=3, cmap="viridis")
fig.colorbar(sc, ax=axes[2], label="fast_charge_ratio")
axes[2].set_xlabel("avg_ambient_temp_c")
axes[2].set_ylabel("peak_temp_during_fast_charge_c")
axes[2].set_title("Pic de température = ambiante + 19 × charge rapide")
savefig(fig, "03_formules_generateur.png")

R.save()
