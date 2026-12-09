"""Piste 7 : modèles de référence sans fuite (validation croisée groupée par batterie).

Tous les scores sont calculés en GroupKFold à 5 plis sur `battery_id` : aucune
batterie n'est à la fois dans l'entraînement et le test.

uv run python reports/scripts/07_baselines.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (balanced_accuracy_score, f1_score, mean_absolute_error, r2_score,
                             recall_score)
from sklearn.model_selection import GroupKFold, KFold
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

from common import (DATA, DEG_ORDER, RISK_ORDER, SEED, USER_FIELDS, Report, load, savefig,
                    setup_plot_style)

setup_plot_style()
R = Report("07_baselines")
df = load(fill_constants=True)
raw = pd.read_csv(DATA, dtype=str)

# ------------------------------------------------------------ préparation
df["battery_age_days"] = df.battery_age_days.fillna((df.observation_date - df.manufacture_date).dt.days)
df["days_since_service"] = (df.observation_date - df.last_service_date).dt.days
INJ_COLS = ["avg_charging_power_kw", "avg_ambient_temp_c", "internal_resistance_mohm",
            "current_avg_a", "charge_time_avg_min", "peak_temp_during_fast_charge_c"]
for c in INJ_COLS:
    inj = raw[c].fillna("").str.extract(r"\.(\d+)$")[0].str.len().fillna(0).gt(3)
    df[c + "_clean"] = df[c].where(~inj)

CAT = ["chemistry", "manufacturer", "vehicle_model", "climate_zone", "bms_firmware_version"]
for c in CAT:
    df[c] = df[c].astype("category")

SAFE_NUM = ["pack_capacity_kwh", "battery_age_days", "cycle_count", "avg_daily_distance_km",
            "avg_charging_power_kw", "fast_charge_ratio", "avg_depth_of_discharge_pct",
            "avg_state_of_charge_pct", "charge_cycles_per_month", "total_energy_throughput_kwh",
            "avg_ambient_temp_c", "humidity_pct", "altitude_m", "voltage_avg_v", "current_avg_a",
            "charge_time_avg_min", "peak_temp_during_fast_charge_c", "service_count", "recall_flag",
            "days_since_service"]
FEATURE_SETS = {
    "U : 8 champs utilisateur": USER_FIELDS,
    "T : télémétrie sans fuite": SAFE_NUM + CAT,
    "T + IR (résistance interne)": SAFE_NUM + CAT + ["internal_resistance_mohm"],
    "T + capacity_fade (fuite)": SAFE_NUM + CAT + ["capacity_fade_pct"],
}
groups = df.battery_id
gkf = GroupKFold(n_splits=5, shuffle=True, random_state=SEED)
SPLITS = list(gkf.split(df, groups=groups))


def oof(model, X, y, splits=SPLITS, proba=False):
    """Prédictions hors pli (chaque ligne prédite par un modèle qui n'a pas vu sa batterie)."""
    out = np.empty(len(X), dtype=object) if not proba and y.dtype.kind in "OUS" or str(y.dtype) in ("str", "category") else np.empty(len(X))
    for tr, te in splits:
        m = clone(model).fit(X.iloc[tr], y.iloc[tr])
        out[te] = m.predict(X.iloc[te])
    return out


def hgb_reg():
    return HistGradientBoostingRegressor(max_iter=400, learning_rate=0.06, categorical_features="from_dtype",
                                         random_state=SEED)


def hgb_clf():
    return HistGradientBoostingClassifier(max_iter=400, learning_rate=0.06, categorical_features="from_dtype",
                                          class_weight="balanced", random_state=SEED)


def reg_metrics(y, p):
    return {"MAE": mean_absolute_error(y, p), "RMSE": np.sqrt(((y - p) ** 2).mean()), "R²": r2_score(y, p)}


def clf_metrics(y, p, order):
    rec = recall_score(y, p, labels=order, average=None)
    out = {"accuracy": (y == p).mean(), "balanced_acc": balanced_accuracy_score(y, p),
           "F1_macro": f1_score(y, p, labels=order, average="macro")}
    out.update({f"rappel_{k}": v for k, v in zip(order, rec)})
    return out


def chem_median_baseline(target):
    p = np.empty(len(df))
    for tr, te in SPLITS:
        med = df.iloc[tr].groupby("chemistry", observed=True)[target].median()
        p[te] = df.iloc[te].chemistry.map(med).astype(float).fillna(df.iloc[tr][target].median()).values
    return p


def chem_mode_baseline(target):
    p = np.empty(len(df), dtype=object)
    for tr, te in SPLITS:
        mode = df.iloc[tr][target].mode()[0]
        p[te] = mode
    return p


# ------------------------------------------------------------ SOH
R.h("SOH (state_of_health_pct)")
y = df.state_of_health_pct
rows = [{"modèle": "Médiane par chimie", **reg_metrics(y, chem_median_baseline("state_of_health_pct"))}]
oof_soh = {}
for name, feats in FEATURE_SETS.items():
    p = oof(hgb_reg(), df[feats], y)
    oof_soh[name] = p
    rows.append({"modèle": f"HGB — {name}", **reg_metrics(y, p)})
soh_tab = pd.DataFrame(rows).set_index("modèle")
R.table(soh_tab, floatfmt=".3f")
pu = oof_soh["U : 8 champs utilisateur"]
err = pd.DataFrame({"soh": y, "abs_err": np.abs(y - pu), "chem": df.chemistry})
R.p("Erreur absolue moyenne du modèle U par tranche de SOH réel :")
R.table(err.groupby(pd.cut(err.soh, [54.9, 70, 80, 90, 95, 100]), observed=False).abs_err.agg(["mean", "count"]),
        floatfmt=".2f")
R.p("Erreur absolue moyenne du modèle U par chimie :")
R.table(err.groupby("chem", observed=True).abs_err.mean(), floatfmt=".2f")
R.p("Plancher de bruit : le SOH fluctue de ~0,85 pt (écart-type) autour de la trajectoire de sa propre batterie "
    "(script 05), soit une MAE incompressible d'environ 0,65–0,7 pt même avec un modèle parfait.")

# importance par permutation du modèle U (sur un pli)
tr, te = SPLITS[0]
m = hgb_reg().fit(df.iloc[tr][USER_FIELDS], y.iloc[tr])
pi = permutation_importance(m, df.iloc[te][USER_FIELDS], y.iloc[te], n_repeats=5, random_state=SEED,
                            scoring="neg_mean_absolute_error")
imp = pd.Series(pi.importances_mean, index=USER_FIELDS).sort_values(ascending=False)
R.p("Importance par permutation (hausse de la MAE en points de SOH quand on mélange la colonne), modèle U, pli 1 :")
R.table(imp.rename("hausse_MAE"), floatfmt=".3f")

# ------------------------------------------------------------ RUL
R.h("RUL (remaining_useful_life_cycles)")
y = df.remaining_useful_life_cycles.astype(float)
rows = [{"modèle": "Médiane par chimie", **reg_metrics(y, chem_median_baseline("remaining_useful_life_cycles"))}]
oof_rul = {}
for name, feats in list(FEATURE_SETS.items())[:3]:
    p = np.clip(oof(hgb_reg(), df[feats], y), 0, None)
    oof_rul[name] = p
    rows.append({"modèle": f"HGB — {name}", **reg_metrics(y, p)})
p = np.clip(oof(hgb_reg(), df[USER_FIELDS].assign(soh_pred=oof_soh["U : 8 champs utilisateur"]), y), 0, None)
rows.append({"modèle": "HGB — U + SOH prédit (hors pli)", **reg_metrics(y, p)})
rul_tab = pd.DataFrame(rows).set_index("modèle")
R.table(rul_tab, floatfmt=".3f")
pu = oof_rul["U : 8 champs utilisateur"]
R.p("Erreur relative du modèle U sur les lignes RUL > 500 : médiane "
    f"{np.median(np.abs(pu - y)[y > 500] / y[y > 500]):.3f}")
R.p("Plancher de bruit : pour une même batterie, RUL + cycles varie de ~18 % (coefficient de variation, script 02).")

R.h("Effet du découpage : par ligne vs par batterie", 3)
R.p("Même modèle, deux validations croisées à 5 plis. Le découpage par ligne laisse des observations "
    "de la même batterie des deux côtés.")
kf_splits = list(KFold(5, shuffle=True, random_state=SEED).split(df))
lin_feats = ["battery_age_days", "cycle_count", "avg_daily_distance_km", "fast_charge_ratio", "avg_ambient_temp_c"]
lin = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LinearRegression())
rows = []
for label, model, X in [
    ("Régression linéaire, 5 features du train.py RUL actuel", lin, df[lin_feats]),
    ("HGB — U : 8 champs utilisateur", hgb_reg(), df[USER_FIELDS]),
    ("HGB — T : télémétrie sans fuite", hgb_reg(), df[SAFE_NUM + CAT]),
]:
    for split_name, sp in [("par ligne (KFold)", kf_splits), ("par batterie (GroupKFold)", SPLITS)]:
        p = oof(model, X, y, splits=sp)
        rows.append({"modèle": label, "découpage": split_name, **reg_metrics(y, p)})
for label, model, X in [("HGB — T : télémétrie sans fuite (SOH)", hgb_reg(), df[SAFE_NUM + CAT])]:
    for split_name, sp in [("par ligne (KFold)", kf_splits), ("par batterie (GroupKFold)", SPLITS)]:
        p = oof(model, X, df.state_of_health_pct, splits=sp)
        rows.append({"modèle": label, "découpage": split_name, **reg_metrics(df.state_of_health_pct, p)})
R.table(pd.DataFrame(rows).set_index(["modèle", "découpage"]), floatfmt=".3f")

# ------------------------------------------------------------ classes
for target, order in [("degradation_category", DEG_ORDER), ("failure_risk_label", RISK_ORDER)]:
    R.h(target)
    y = df[target].astype(str)
    rows = [{"modèle": "Classe majoritaire", **clf_metrics(y, chem_mode_baseline(target), order)}]
    for name, feats in list(FEATURE_SETS.items())[:3]:
        p = oof(hgb_clf(), df[feats], y)
        rows.append({"modèle": f"HGB équilibré — {name}", **clf_metrics(y, p, order)})
    # deux étapes : SOH prédit hors pli -> classe
    soh_u = oof_soh["U : 8 champs utilisateur"]
    if target == "degradation_category":
        p_rule = np.select([soh_u < 70, soh_u <= 80], ["Critical", "Accelerated"], "Normal")
        rows.append({"modèle": "Règle 70/80 appliquée au SOH prédit par U", **clf_metrics(y, p_rule, order)})
        true_rule = np.select([df.state_of_health_pct < 70, df.state_of_health_pct <= 80], ["Critical", "Accelerated"], "Normal")
        rows.append({"modèle": "Plafond : règle 70/80 sur le SOH réel", **clf_metrics(y, true_rule, order)})
    Xs = df[USER_FIELDS].assign(soh_pred=soh_u)
    p = oof(hgb_clf(), Xs, y)
    rows.append({"modèle": "HGB équilibré — U + SOH prédit (hors pli)", **clf_metrics(y, p, order)})
    tree = DecisionTreeClassifier(max_depth=3, min_samples_leaf=50, class_weight="balanced", random_state=SEED)
    p = oof(tree, df[["state_of_health_pct"]], y)
    rows.append({"modèle": "Plafond : arbre (prof. 3, équilibré) sur le SOH réel", **clf_metrics(y, p, order)})
    tab = pd.DataFrame(rows).set_index("modèle")
    R.table(tab, floatfmt=".3f")

R.p("Lecture : « Plafond » = ce qu'on obtiendrait si l'on connaissait le vrai SOH ; ce n'est pas un modèle "
    "utilisable, juste la borne supérieure due au bruit des labels.")

# ------------------------------------------------------------ fuite + imputation en production
R.h("Ce que devient un modèle entraîné avec une fuite quand l'API impute la colonne")
R.p("Scénario du front : seules 8 colonnes sont saisies, les autres sont remplies par la médiane "
    "d'entraînement. On entraîne sur la télémétrie + `capacity_fade_pct` et/ou `internal_resistance_mohm` "
    "(comme le train_failure_risk.py actuel ; IR seule pour train_degradation.py), puis on teste (batteries jamais vues) en remplaçant ces deux "
    "colonnes et toutes les colonnes non saisies par leur médiane d'entraînement.")
rows = []
for target, order, extra in [
    ("failure_risk_label", RISK_ORDER, ["capacity_fade_pct", "internal_resistance_mohm"]),
    ("degradation_category", DEG_ORDER, ["capacity_fade_pct", "internal_resistance_mohm"]),
    ("degradation_category", DEG_ORDER, ["internal_resistance_mohm"]),
]:
    leak_feats = SAFE_NUM + CAT + extra
    y = df[target].astype(str)
    p_full = np.empty(len(df), dtype=object)
    p_imp = np.empty(len(df), dtype=object)
    for tr, te in SPLITS:
        m = hgb_clf().fit(df.iloc[tr][leak_feats], y.iloc[tr])
        p_full[te] = m.predict(df.iloc[te][leak_feats])
        Xte = df.iloc[te][leak_feats].copy()
        for c in leak_feats:
            if c in USER_FIELDS:
                continue
            if isinstance(Xte[c].dtype, pd.CategoricalDtype):
                Xte[c] = pd.Categorical([df.iloc[tr][c].mode()[0]] * len(Xte), categories=df[c].cat.categories)
            else:
                Xte[c] = df.iloc[tr][c].median()
        p_imp[te] = m.predict(Xte)
    for label, p in [("test avec les vraies colonnes", p_full), ("test façon API (non saisies = médiane)", p_imp)]:
        dist = pd.Series(p).value_counts(normalize=True).reindex(order).fillna(0)
        met = clf_metrics(y, p, order)
        rows.append({"cible": target, "colonnes en plus": " + ".join(extra), "évaluation": label,
                     **{k: met[k] for k in ("accuracy", "balanced_acc", "F1_macro")},
                     "classes_prédites": " / ".join(f"{k} {100 * v:.0f} %" for k, v in dist.items())})
R.table(pd.DataFrame(rows).set_index(["cible", "colonnes en plus", "évaluation"]), floatfmt=".3f")
R.p("À comparer aux modèles « U : 8 champs utilisateur » ci-dessus, entraînés directement sur ce que le front fournit.")

# ------------------------------------------------------------ nouvelles features (mode 8 champs)
R.h("Nouvelles features à partir des 8 champs")
y = df.state_of_health_pct
X = df[USER_FIELDS].copy()
X["cycles_per_day"] = X.cycle_count / X.battery_age_days
X["equiv_full_cycles"] = X.total_energy_throughput_kwh / X.pack_capacity_kwh
X["cycle_count_filled"] = X.cycle_count.fillna(X.equiv_full_cycles / 0.925)  # énergie = cycles × cap × 0,925 en moyenne
rows = []
for label, cols in [("U (référence)", USER_FIELDS),
                    ("U + cycles_per_day", USER_FIELDS + ["cycles_per_day"]),
                    ("U + equiv_full_cycles", USER_FIELDS + ["equiv_full_cycles"]),
                    ("U + cycles imputés par l'énergie", [c for c in USER_FIELDS if c != "cycle_count"] + ["cycle_count_filled"])]:
    rows.append({"variante": label, **reg_metrics(y, oof(hgb_reg(), X[cols], y))})
R.table(pd.DataFrame(rows).set_index("variante"), floatfmt=".3f")

# modèle linéaire « physique » interprétable
Z = pd.DataFrame(index=df.index)
age = df.battery_age_days.fillna(df.battery_age_days.median())
cyc = X.cycle_count_filled.fillna(X.cycle_count_filled.median())
temp = df.avg_ambient_temp_c.fillna(df.avg_ambient_temp_c.median())
fcr = df.fast_charge_ratio.fillna(df.fast_charge_ratio.median())
dod = df.avg_depth_of_discharge_pct.fillna(df.avg_depth_of_discharge_pct.median())
for ch in ["LFP", "NMC", "NCA", "LMO"]:
    is_ch = (df.chemistry == ch).astype(float)
    Z[f"{ch}"] = is_ch
    Z[f"{ch}_cycles"] = is_ch * cyc
    Z[f"{ch}_sqrt_age"] = is_ch * np.sqrt(age)
    Z[f"{ch}_sqrt_cycles"] = is_ch * np.sqrt(cyc)
base = cyc / 1000 + np.sqrt(age) / 30
Z["stress_temp"] = (temp - 25).clip(lower=0) * base
Z["stress_fcr"] = fcr * base
Z["stress_dod"] = (dod - 60).clip(lower=0) * base
p = np.clip(oof(LinearRegression(), Z, y), 55, 100)
R.p(f"Régression linéaire « physique » (par chimie : cycles, √âge, √cycles ; + termes de stress chaleur, "
    f"charge rapide, DoD multipliés par l'usure) sur les 8 champs : MAE {mean_absolute_error(y, p):.3f}, "
    f"R² {r2_score(y, p):.3f}. Moins précise que le gradient boosting mais lisible coefficient par coefficient.")

# ------------------------------------------------------------ figure
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
s = soh_tab["MAE"]
axes[0].barh(s.index[::-1], s.values[::-1], color=["#c53030" if "fuite" in i else "#2b6cb0" for i in s.index[::-1]])
axes[0].axvline(0.68, color="k", ls="--", lw=0.8)
axes[0].text(0.7, 0.2, "plancher de bruit ≈ 0,68", fontsize=7)
axes[0].set_xlabel("MAE (points de SOH), GroupKFold 5 plis")
axes[0].set_title("SOH : ce qui est atteignable sans fuite")
yv = df.state_of_health_pct
samp = np.random.default_rng(0).choice(len(df), 6000, replace=False)
axes[1].scatter(yv.iloc[samp], oof_soh["U : 8 champs utilisateur"][samp], s=3, alpha=0.4, color="#2b6cb0")
axes[1].plot([55, 100], [55, 100], color="k", lw=0.8)
axes[1].set_xlabel("SOH réel")
axes[1].set_ylabel("SOH prédit (hors pli, 8 champs)")
axes[1].set_title("Modèle à 8 champs : prédit vs réel")
savefig(fig, "07_baselines_soh.png")

R.save()
