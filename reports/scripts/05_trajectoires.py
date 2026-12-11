"""Piste 5 : trajectoires par batterie.

uv run python reports/scripts/05_trajectoires.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import KFold, cross_val_predict

from common import (CHEM_COLORS, CHEM_ORDER, CLIMATE_ORDER, DATA, Report, add_reference_fade,
                    battery_slopes, load, pct, savefig, setup_plot_style)

setup_plot_style()
R = Report("05_trajectoires")
df = load(fill_constants=True)
raw = pd.read_csv(DATA, dtype=str)
for c in ["avg_charging_power_kw", "avg_ambient_temp_c", "peak_temp_during_fast_charge_c"]:
    inj = raw[c].fillna("").str.extract(r"\.(\d+)$")[0].str.len().fillna(0).gt(3)
    df.loc[inj, c] = np.nan
df = add_reference_fade(df)
df["years"] = df.age / 365.25

# ------------------------------------------------------------ pentes
R.h("Vitesse de perte de SOH par batterie")
s_cyc = battery_slopes(df, "cycle_count") * -100  # points perdus pour 100 cycles
s_year = battery_slopes(df, "years") * -1           # points perdus par an
bat = df.groupby("battery_id").agg(
    chemistry=("chemistry", "first"), climate_zone=("climate_zone", "first"),
    manufacturer=("manufacturer", "first"), vehicle_model=("vehicle_model", "first"),
    pack_capacity_kwh=("pack_capacity_kwh", "first"),
    n_obs=("state_of_health_pct", "size"),
    fcr=("fast_charge_ratio", "mean"), dod=("avg_depth_of_discharge_pct", "mean"),
    soc=("avg_state_of_charge_pct", "mean"), temp=("avg_ambient_temp_c", "mean"),
    peak_temp=("peak_temp_during_fast_charge_c", "mean"),
    power=("avg_charging_power_kw", "mean"), km_day=("avg_daily_distance_km", "mean"),
    charges_month=("charge_cycles_per_month", "mean"), humidity=("humidity_pct", "mean"),
    altitude=("altitude_m", "mean"), excess=("excess", "median"),
    min_soh=("state_of_health_pct", "min"), max_cycles=("cycle_count", "max"), max_age=("years", "max"),
)
bat["cycles_per_day"] = (df.cycle_count / df.age).groupby(df.battery_id).median()
bat["pts_per_100_cycles"] = s_cyc
bat["pts_per_year"] = s_year
R.p(f"Pentes estimées par moindres carrés pour les batteries avec ≥ 5 observations exploitables "
    f"({bat.pts_per_100_cycles.notna().sum()} batteries).")
R.table(bat.groupby("chemistry")[["pts_per_100_cycles", "pts_per_year", "cycles_per_day"]]
        .agg(["median", lambda s: s.quantile(0.1), lambda s: s.quantile(0.9)])
        .set_axis([f"{a}_{b}" for a in ["pts/100cyc", "pts/an", "cycles/jour"] for b in ["médiane", "q10", "q90"]], axis=1)
        .reindex(CHEM_ORDER), floatfmt=".2f")

# ------------------------------------------------------------ bruit autour de la trajectoire
R.h("Bruit autour de la trajectoire individuelle", 3)
res_list = []
for bid, g in df.dropna(subset=["cycle_count", "age"]).groupby("battery_id"):
    g = g[(g.state_of_health_pct < 100) & (g.state_of_health_pct > 55)]
    if len(g) < 8:
        continue
    X = np.c_[g.cycle_count, np.sqrt(g.age)]
    lr = LinearRegression().fit(X, g.state_of_health_pct)
    r = g.state_of_health_pct - lr.predict(X)
    res_list.append(pd.DataFrame({"battery_id": bid, "age": g.age, "res": r * np.sqrt(len(g) / (len(g) - 3))}))
res = pd.concat(res_list)
R.p(f"- Résidu d'un ajustement SOH ~ cycles + √âge propre à chaque batterie (bornes 55/100 exclues) : "
    f"écart-type {res.res.std():.2f} pt, MAD×1,4826 {stats.median_abs_deviation(res.res, scale='normal'):.2f} pt, "
    f"aplatissement {stats.kurtosis(res.res):.2f}")
res = res.sort_values(["battery_id", "age"])
lag = res.groupby("battery_id").res.shift()
m = lag.notna()
R.p(f"- Autocorrélation lag-1 des résidus successifs d'une même batterie : {np.corrcoef(res.res[m], lag[m])[0, 1]:.3f} "
    f"→ le bruit est tiré indépendamment à chaque observation (pas de dérive capteur).")
R.p(f"- Batteries dont le SOH remonte d'au moins 1 point entre deux observations successives : "
    f"{pct((df.sort_values(['battery_id', 'age']).groupby('battery_id').state_of_health_pct.diff() >= 1).groupby(df.battery_id).any().mean())}")

# ------------------------------------------------------------ batteries rapides
R.h("Ce qui distingue les batteries qui vieillissent vite")
R.p("Indicateur : médiane par batterie du ratio fade observé / fade attendu (modèle de référence par chimie, "
    "cycles et âge, cf. script 04). 1,2 = la batterie a perdu 20 % de capacité de plus que prévu.")
b = bat.dropna(subset=["excess"])
R.p(f"- {len(b)} batteries ; ratio médian {b.excess.median():.3f}, q10 {b.excess.quantile(0.1):.3f}, "
    f"q90 {b.excess.quantile(0.9):.3f}")
b = b.assign(groupe=pd.qcut(b.excess, 4, labels=["Q1 lentes", "Q2", "Q3", "Q4 rapides"]))
num = ["fcr", "dod", "soc", "temp", "peak_temp", "power", "km_day", "charges_month", "cycles_per_day",
       "humidity", "altitude", "pack_capacity_kwh"]
comp = b.groupby("groupe", observed=False)[num].mean().T
comp["écart_Q4-Q1"] = comp["Q4 rapides"] - comp["Q1 lentes"]
sp = {c: stats.spearmanr(b[c], b.excess, nan_policy="omit").statistic for c in num}
comp["spearman_avec_ratio"] = pd.Series(sp)
comp = comp.sort_values("spearman_avec_ratio", key=abs, ascending=False)
R.table(comp, floatfmt=".3f")

for cat in ["climate_zone", "chemistry", "manufacturer", "vehicle_model"]:
    t = pd.crosstab(b[cat], b.groupe, normalize="index").mul(100)
    t["ratio_médian"] = b.groupby(cat).excess.median()
    R.p(f"Répartition des quartiles par {cat} (% en ligne) :")
    R.table(t, floatfmt=".3g")

# combien de la variabilité entre batteries est expliquée par l'usage observé ?
X = pd.get_dummies(b[num + ["chemistry", "climate_zone", "manufacturer", "vehicle_model"]], drop_first=True).astype(float)
X = X.fillna(X.median())
pred_lin = cross_val_predict(LinearRegression(), X, b.excess, cv=KFold(5, shuffle=True, random_state=0))
pred_hgb = cross_val_predict(HistGradientBoostingRegressor(max_iter=200, random_state=0), X, b.excess,
                             cv=KFold(5, shuffle=True, random_state=0))
r2 = lambda y, p: 1 - ((y - p) ** 2).sum() / ((y - y.mean()) ** 2).sum()  # noqa: E731
R.p(f"- Part de la variance du ratio entre batteries expliquée par l'usage et le contexte moyens "
    f"(validation croisée 5 plis) : régression linéaire R² {r2(b.excess, pred_lin):.3f}, "
    f"gradient boosting R² {r2(b.excess, pred_hgb):.3f}")
R.p("  → la majorité de l'écart entre batteries vient d'un facteur caché propre à chaque batterie "
    "(« qualité de fabrication » d'après la documentation du jeu), invisible dans les colonnes.")
lin = LinearRegression().fit(X[["fcr", "dod", "temp", "soc"]].fillna(0), b.excess)
R.p("- Régression linéaire du ratio sur les 4 facteurs d'usage moyens (coefficients) : "
    + ", ".join(f"{k} {v:+.4f}" for k, v in zip(["fcr", "dod", "temp", "soc"], lin.coef_)))

R.h("Fin de vie", 3)
eol = df[df.state_of_health_pct <= 80].groupby("battery_id").agg(age_eol=("years", "min"), cyc_eol=("cycle_count", "min"))
eol = eol.join(bat[["chemistry"]])
R.p("Première observation à SOH ≤ 80 % (batteries qui l'atteignent) :")
t = eol.groupby("chemistry").agg(n=("age_eol", "size"), âge_médian_ans=("age_eol", "median"),
                                 cycles_médians=("cyc_eol", "median")).reindex(CHEM_ORDER)
t["%_des_batteries"] = 100 * t.n / bat.chemistry.value_counts().reindex(CHEM_ORDER)
R.table(t, floatfmt=".1f")

# ------------------------------------------------------------ figures
fig, axes = plt.subplots(1, 4, figsize=(15, 3.6), sharey=True)
rng = np.random.default_rng(0)
for ax, ch in zip(axes, CHEM_ORDER):
    ids = rng.choice(bat[bat.chemistry == ch].index, 25, replace=False)
    for bid in ids:
        g = df[df.battery_id == bid].sort_values("cycle_count")
        ax.plot(g.cycle_count, g.state_of_health_pct, lw=0.8, alpha=0.7, marker=".", ms=2, color=CHEM_COLORS[ch])
    ax.axhline(80, color="k", ls="--", lw=0.8)
    ax.set_title(f"{ch} : 25 batteries au hasard")
    ax.set_xlabel("cycle_count")
axes[0].set_ylabel("state_of_health_pct")
savefig(fig, "05_trajectoires.png")

fig, axes = plt.subplots(1, 3, figsize=(14, 3.6))
for ch in CHEM_ORDER:
    axes[0].hist(bat.loc[bat.chemistry == ch, "pts_per_100_cycles"].clip(-1, 6), bins=60, histtype="step", lw=1.5,
                 label=ch, color=CHEM_COLORS[ch])
axes[0].set_xlabel("points de SOH perdus pour 100 cycles")
axes[0].set_title("Vitesse de dégradation par batterie")
axes[0].legend()
axes[1].hist(b.excess.clip(0.4, 2), bins=60, color="#6b46c1")
axes[1].axvline(1, color="k", lw=0.8)
axes[1].set_xlabel("ratio fade observé / attendu (médiane par batterie)")
axes[1].set_title("Écart à la trajectoire « normale »")
c = comp.spearman_avec_ratio.sort_values()
axes[2].barh(c.index, c.values, color=["#c53030" if v > 0 else "#2b6cb0" for v in c.values])
axes[2].set_xlabel("Spearman avec le ratio (par batterie)")
axes[2].set_title("Usage moyen et vitesse de vieillissement")
savefig(fig, "05_vitesse_batteries.png")

R.save()
