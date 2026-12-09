"""Piste 1 : structure et qualité du jeu de données.

uv run python reports/scripts/01_structure_qualite.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

from common import (DATA, IDS, TARGETS, Report, battery_slopes, load, pct, savefig,
                    setup_plot_style)

setup_plot_style()
R = Report("01_structure_qualite")
df = load()
raw = pd.read_csv(DATA, dtype=str)  # version texte pour compter les décimales

# ---------------------------------------------------------------- structure
R.h("Dimensions et types")
R.p(f"- Lignes : {len(df):,}".replace(",", " "))
R.p(f"- Colonnes : {df.shape[1]}")
R.p(f"- Batteries distinctes (`battery_id`) : {df.battery_id.nunique()}")
R.p(f"- Observations distinctes (`observation_id`) : {df.observation_id.nunique()}")

info = pd.DataFrame({
    "type": df.dtypes.astype(str),
    "n_uniques": df.nunique(),
    "manquants_%": (df.isna().mean() * 100).round(2),
})
R.table(info, floatfmt=".2f")

# --------------------------------------------------------------- manquants
R.h("Valeurs manquantes")
miss = df.isna().mean().sort_values(ascending=False)
feat_miss = miss.drop(TARGETS + IDS + ["last_service_date"])
R.p(f"- Colonnes sans aucun manquant : {', '.join(miss[miss == 0].index)}")
R.p(f"- Taux de manquants des autres colonnes (hors last_service_date) : "
    f"min {pct(feat_miss.min())}, médiane {pct(feat_miss.median())}, max {pct(feat_miss.max())}")
R.p(f"- `last_service_date` : {pct(miss['last_service_date'])} de manquants")

# last_service_date manquant = jamais révisé ?
svc0 = df.service_count == 0
R.p(f"- Lignes avec service_count = 0 : {svc0.sum()} ; parmi elles, last_service_date manquant : "
    f"{df.loc[svc0, 'last_service_date'].isna().mean():.3f}")
R.p(f"- Lignes avec service_count > 0 et last_service_date manquant : "
    f"{((df.service_count > 0) & df.last_service_date.isna()).sum()}")
R.p(f"- Lignes avec service_count manquant et last_service_date manquant : "
    f"{(df.service_count.isna() & df.last_service_date.isna()).sum()} sur {df.service_count.isna().sum()}")
R.p("  → le manque de `last_service_date` est structurel (aucune révision), pas une panne de capteur.")

# Le motif est-il aléatoire ? 1) nombre de manquants par ligne vs loi binomiale-Poisson
cols_inj = feat_miss.index.tolist()
n_miss_row = df[cols_inj].isna().sum(axis=1)
p = df[cols_inj].isna().mean().values
# distribution attendue si indépendance (Poisson-binomiale approchée par simulation)
rng = np.random.default_rng(42)
sim = (rng.random((200_000, len(p))) < p).sum(axis=1)
comp = pd.DataFrame({
    "observé_%": n_miss_row.value_counts(normalize=True).sort_index() * 100,
    "attendu_si_indépendant_%": pd.Series(sim).value_counts(normalize=True).sort_index() * 100,
}).fillna(0).head(7)
R.p("Nombre de colonnes manquantes par ligne (colonnes de features, hors last_service_date) :")
R.table(comp, floatfmt=".2f")

# 2) corrélation entre indicateurs de manquants
ind = df[cols_inj].isna().astype(int)
cm = ind.corr().where(~np.eye(len(cols_inj), dtype=bool))
R.p(f"- Corrélation max entre deux indicateurs de manquants : {cm.abs().max().max():.4f}")

# 3) le manque dépend-il des cibles ou de la chimie ?
rows = []
for c in cols_inj:
    m = df[c].isna()
    t = stats.ttest_ind(df.loc[m, "state_of_health_pct"], df.loc[~m, "state_of_health_pct"], equal_var=False)
    ct = pd.crosstab(m, df["failure_risk_label"])
    chi = stats.chi2_contingency(ct)
    rows.append({"colonne": c, "SOH_moy_si_manquant": df.loc[m, "state_of_health_pct"].mean(),
                 "SOH_moy_sinon": df.loc[~m, "state_of_health_pct"].mean(),
                 "p_ttest_SOH": t.pvalue, "p_chi2_risque": chi.pvalue})
mt = pd.DataFrame(rows).set_index("colonne")
R.p("Le manque dépend-il de la cible ? (test de Welch sur le SOH, chi² sur le risque)")
R.table(mt, floatfmt=".3f")
n_sig = (mt[["p_ttest_SOH", "p_chi2_risque"]] < 0.05 / len(cols_inj)).sum().sum()
R.p(f"- Tests significatifs après correction de Bonferroni (α = 0,05/{len(cols_inj)}) : {n_sig} "
    f"sur {2 * len(cols_inj)}")

fig, ax = plt.subplots(figsize=(7, 6))
miss.drop(IDS + TARGETS).sort_values().mul(100).plot.barh(ax=ax, color="#2b6cb0")
ax.set_xlabel("% de valeurs manquantes")
ax.set_title("Valeurs manquantes par colonne (cibles et IDs : 0 %)")
savefig(fig, "01_manquants.png")

# --------------------------------------------------------------- doublons
R.h("Doublons")
R.p(f"- Lignes strictement identiques : {df.duplicated().sum()}")
R.p(f"- `observation_id` dupliqués : {df.observation_id.duplicated().sum()}")
R.p(f"- Lignes identiques hors `observation_id` : {df.drop(columns='observation_id').duplicated().sum()}")
key = ["battery_id", "observation_date"]
R.p(f"- Couples (battery_id, observation_date) dupliqués (dates non manquantes) : "
    f"{df.dropna(subset=['observation_date']).duplicated(key).sum()}")

# ------------------------------------------------------------- aberrantes
R.h("Valeurs aberrantes")
R.p("Les valeurs injectées par le générateur se trahissent par leur précision : "
    "les colonnes sont arrondies à 1 ou 2 décimales, mais certaines valeurs en ont 11 à 17 "
    "(multipliées après l'arrondi).")
dec_rows = []
for c in raw.columns:
    s = raw[c].dropna()
    if not s.str.match(r"^-?\d+(\.\d+)?$").all():
        continue
    dec = s.str.extract(r"\.(\d+)$")[0].str.len().fillna(0)
    n_long = int((dec > 3).sum())
    if n_long:
        dec_rows.append({"colonne": c, "n_valeurs_longues": n_long, "%_des_non_manquants": 100 * n_long / len(s)})
dec_df = pd.DataFrame(dec_rows).set_index("colonne")
R.table(dec_df, floatfmt=".2f")

outlier_cols = dec_df.index.tolist()
is_out = pd.DataFrame({c: raw[c].fillna("").str.extract(r"\.(\d+)$")[0].str.len().fillna(0).gt(3)
                       for c in outlier_cols})
R.p(f"- Lignes touchées par au moins une valeur injectée : {is_out.any(axis=1).sum()} "
    f"({pct(is_out.any(axis=1).mean())})")

# Facteur multiplicatif : on compare à la médiane des valeurs normales de la même batterie
fac_rows = []
for c in outlier_cols:
    med = df[c].where(~is_out[c]).groupby(df.battery_id).transform("median")
    ratio = (df.loc[is_out[c], c] / med[is_out[c]]).dropna()
    normal = df[c].where(~is_out[c])
    lo, hi = normal.quantile([0.001, 0.999])
    inside = df.loc[is_out[c], c].between(lo, hi).mean()
    fac_rows.append({"colonne": c, "ratio_q05": ratio.quantile(0.05), "ratio_q25": ratio.quantile(0.25),
                     "ratio_q75": ratio.quantile(0.75), "ratio_q95": ratio.quantile(0.95),
                     "%_ratio_0.6-1.4": 100 * ratio.between(0.6, 1.4).mean(),
                     "%_dans_plage_normale_0.1-99.9": 100 * inside})
R.p("Rapport entre la valeur injectée et la médiane des valeurs normales de la même batterie "
    "(colonne ambiante/pic de température : ratio peu lisible près de 0 °C) :")
R.table(pd.DataFrame(fac_rows).set_index("colonne"), floatfmt=".2f")
R.p("Lecture : la valeur est divisée (ratio ≈ 0,2–0,5) ou multipliée (ratio ≈ 1,5–2,5) ; "
    "la grande majorité reste dans la plage des valeurs normales, donc invisible à une règle de seuil.")

# Règle IQR classique, pour comparaison
iqr_rows = []
for c in df.select_dtypes("number").columns.drop(["state_of_health_pct", "remaining_useful_life_cycles"]):
    q1, q3 = df[c].quantile([0.25, 0.75])
    out = (df[c] < q1 - 3 * (q3 - q1)) | (df[c] > q3 + 3 * (q3 - q1))
    if out.sum():
        caught = (out & is_out[c]).sum() if c in outlier_cols else 0
        iqr_rows.append({"colonne": c, "hors_3IQR": int(out.sum()), "dont_injectées": int(caught),
                         "injectées_total": int(is_out[c].sum()) if c in outlier_cols else 0})
R.p("Règle 3×IQR (hors cibles) : la règle classique ne retrouve qu'une partie des valeurs injectées, "
    "et signale des valeurs légitimes sur les variables à queue lourde (cycles, énergie).")
R.table(pd.DataFrame(iqr_rows).set_index("colonne"))

# Plages physiques
R.h("Plages et unités", 3)
phys = df.select_dtypes("number").agg(["min", "median", "max"]).T
R.table(phys, floatfmt=".4g")
R.p(f"- Température ambiante > 50 °C : {(df.avg_ambient_temp_c > 50).sum()} lignes, "
    f"dont injectées : {((df.avg_ambient_temp_c > 50) & is_out['avg_ambient_temp_c']).sum()}")
R.p(f"- Temps de charge > 600 min : {(df.charge_time_avg_min > 600).sum()} lignes, "
    f"dont injectées : {((df.charge_time_avg_min > 600) & is_out['charge_time_avg_min']).sum()}")
R.p(f"- SOH bloqué aux bornes : {(df.state_of_health_pct == 100).sum()} lignes à 100 %, "
    f"{(df.state_of_health_pct == 55).sum()} lignes à 55 % (plancher)")
R.p(f"- `capacity_fade_pct` max : {df.capacity_fade_pct.max()} (= 100 − 55)")
R.p(f"- fast_charge_ratio dans [0, 1] : {df.fast_charge_ratio.between(0, 1).sum()} / "
    f"{df.fast_charge_ratio.notna().sum()}")

# --------------------------------------------------------------- batteries
R.h("Batteries, observations et période couverte")
n_obs = df.groupby("battery_id").size()
R.p(f"- Observations par batterie : min {n_obs.min()}, médiane {n_obs.median():.0f}, "
    f"moyenne {n_obs.mean():.1f}, max {n_obs.max()}")
R.p(f"- `manufacture_date` : du {df.manufacture_date.min().date()} au {df.manufacture_date.max().date()}")
R.p(f"- `observation_date` : du {df.observation_date.min().date()} au {df.observation_date.max().date()}")
R.p(f"- `battery_age_days` : de {df.battery_age_days.min():.0f} à {df.battery_age_days.max():.0f} jours "
    f"({df.battery_age_days.max() / 365.25:.1f} ans)")
age_dates = (df.observation_date - df.manufacture_date).dt.days
both = age_dates.notna() & df.battery_age_days.notna()
R.p(f"- Âge calculé par les dates = battery_age_days sur {(age_dates[both] == df.battery_age_days[both]).mean():.4f} "
    f"des {both.sum()} lignes où les deux existent")
fill = df.battery_age_days.isna() & age_dates.notna()
R.p(f"- battery_age_days manquant mais récupérable par les dates : {fill.sum()} lignes "
    f"(sur {df.battery_age_days.isna().sum()} manquants)")
R.p(f"- last_service_date postérieure à l'observation : {(df.last_service_date > df.observation_date).sum()} ; "
    f"antérieure à la fabrication : {(df.last_service_date < df.manufacture_date).sum()}")

per_year = df.observation_date.dt.year.value_counts().sort_index()
R.p("Observations par année :")
R.table(per_year.rename("n_obs"))
span = df.groupby("battery_id").battery_age_days.agg(lambda s: s.max() - s.min())
R.p(f"- Durée suivie par batterie (max − min de l'âge) : médiane {span.median():.0f} j, "
    f"min {span.min():.0f} j, max {span.max():.0f} j")
first_age = df.groupby("battery_id").battery_age_days.min()
R.p(f"- Âge à la première observation : médiane {first_age.median():.0f} j "
    f"(les batteries sont suivies dès leurs premières semaines)")

# Colonnes constantes par batterie / part de variance entre batteries
R.h("Ce qui est constant par batterie", 3)
const_rows = []
for c in df.columns.drop(IDS):
    nun = df.groupby("battery_id")[c].nunique(dropna=True)
    row = {"colonne": c, "%_batteries_constantes": 100 * (nun <= 1).mean(), "valeurs_distinctes_moy": nun.mean()}
    if pd.api.types.is_numeric_dtype(df[c]):
        within = (df[c] - df.groupby("battery_id")[c].transform("mean")).var()
        row["part_variance_entre_batteries"] = 1 - within / df[c].var()
    const_rows.append(row)
const = pd.DataFrame(const_rows).set_index("colonne").sort_values("%_batteries_constantes", ascending=False)
R.table(const, floatfmt=".2f")
R.p("Lecture : `part_variance_entre_batteries` proche de 1 = la colonne caractérise la batterie ; "
    "proche de 0 = elle est retirée au hasard à chaque observation (altitude, humidité, recall_flag).")

# Compteurs cumulés censés croître avec l'âge
R.h("Compteurs cumulés non monotones", 3)
d = df.dropna(subset=["battery_age_days"]).sort_values(["battery_id", "battery_age_days"])
mono = []
for c in ["cycle_count", "total_energy_throughput_kwh", "service_count", "state_of_health_pct",
          "internal_resistance_mohm"]:
    diff = d.groupby("battery_id")[c].diff().dropna()
    mono.append({"colonne": c, "%_baisses": 100 * (diff < 0).mean(), "%_hausses": 100 * (diff > 0).mean()})
R.p("Entre deux observations successives d'une même batterie (triées par âge) :")
R.table(pd.DataFrame(mono).set_index("colonne"), floatfmt=".1f")
fw = df.groupby("battery_id").bms_firmware_version.nunique()
R.p(f"- Versions de firmware BMS distinctes par batterie : médiane {fw.median():.0f} "
    f"(la version change au hasard d'une observation à l'autre, y compris vers une version plus ancienne)")
rc = df.groupby("battery_id").recall_flag.agg(lambda s: s.nunique())
R.p(f"- Batteries dont recall_flag change entre observations : {pct((rc > 1).mean())}")

# figures
fig, axes = plt.subplots(1, 3, figsize=(13, 3.6))
n_obs.plot.hist(bins=range(n_obs.min(), n_obs.max() + 2), ax=axes[0], color="#2b6cb0")
axes[0].set_xlabel("observations par batterie")
axes[0].set_title("Observations par batterie")
df.observation_date.dt.to_period("Q").value_counts().sort_index().plot.bar(ax=axes[1], color="#2f855a", width=0.9)
axes[1].set_title("Observations par trimestre")
axes[1].set_xlabel("")
axes[1].tick_params(axis="x", labelrotation=90, labelsize=6)
df.battery_age_days.div(365.25).plot.hist(bins=40, ax=axes[2], color="#dd6b20")
axes[2].set_xlabel("âge à l'observation (années)")
axes[2].set_title("Âge des batteries")
savefig(fig, "01_batteries_periode.png")

R.save()
