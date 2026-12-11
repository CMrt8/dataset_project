"""Piste 4 : facteurs de dégradation.

Méthode : le SOH dépend d'abord de la chimie, des cycles et de l'âge. Pour isoler
l'effet des autres facteurs, on ajuste par chimie un modèle de référence
fade_attendu = a·cycles + b·√âge + c·√cycles, puis on regarde le ratio
fade_observé / fade_attendu (1 = dégradation « normale » pour cette chimie,
ces cycles et cet âge ; 1,2 = 20 % de perte en plus).

uv run python reports/scripts/04_facteurs.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

from common import (CHEM_COLORS, CHEM_ORDER, CLIMATE_ORDER, DATA, Report, load, savefig,
                    setup_plot_style)

setup_plot_style()
R = Report("04_facteurs")
df = load(fill_constants=True)
raw = pd.read_csv(DATA, dtype=str)
for c in ["avg_charging_power_kw", "avg_ambient_temp_c", "peak_temp_during_fast_charge_c",
          "charge_time_avg_min", "current_avg_a"]:
    inj = raw[c].fillna("").str.extract(r"\.(\d+)$")[0].str.len().fillna(0).gt(3)
    df.loc[inj, c] = np.nan  # valeurs injectées retirées pour cette analyse

df["age"] = df.battery_age_days.fillna((df.observation_date - df.manufacture_date).dt.days)
df["fade"] = 100 - df.state_of_health_pct

# ------------------------------------------------------------ chimie, cycles, âge
R.h("Chimie, cycles et âge")
d = df.dropna(subset=["cycle_count", "chemistry"])
d = d[d.cycle_count >= 200]
rate = (d.fade / d.cycle_count * 100).groupby(d.chemistry).agg(["median", "mean", "count"]).reindex(CHEM_ORDER)
rate.columns = ["fade_médian_pour_100_cycles", "fade_moyen_pour_100_cycles", "n_obs"]
R.p("Perte de SOH par 100 cycles (observations ≥ 200 cycles, ratio brut fade / cycles) :")
R.table(rate, floatfmt=".2f")

R.p("SOH médian par chimie et tranche de cycles :")
cb = pd.cut(df.cycle_count, [0, 250, 500, 1000, 1500, 2000, 3000, 6000])
R.table(df.pivot_table(index=cb, columns="chemistry", values="state_of_health_pct", aggfunc="median",
                       observed=False)[CHEM_ORDER], floatfmt=".1f")
eol = df[df.state_of_health_pct <= 80].groupby("chemistry").cycle_count.median().reindex(CHEM_ORDER)
R.p("Cycles médians des observations à SOH ≤ 80 % : " + ", ".join(f"{k} {v:.0f}" for k, v in eol.items()))

R.h("Vieillissement calendaire : à cycles égaux, l'âge compte", 3)
d = df.dropna(subset=["cycle_count", "age"])
ab = pd.cut(d.age / 365.25, [0, 1, 2, 3, 4, 6.1], labels=["<1 an", "1–2 ans", "2–3 ans", "3–4 ans", ">4 ans"])
cb = pd.cut(d.cycle_count, [0, 250, 500, 1000, 1500, 2500])
R.p("Fade moyen (100 − SOH, en points) par tranche de cycles (lignes) et d'âge (colonnes) :")
piv_cal = d.pivot_table(index=cb, columns=ab, values="fade", aggfunc="mean", observed=False)
cnt_cal = d.pivot_table(index=cb, columns=ab, values="fade", aggfunc="count", observed=False)
R.table(piv_cal.where(cnt_cal >= 30), floatfmt=".1f")
R.p("(cellules avec moins de 30 observations masquées)")

# modèle de référence
base_rows = []
df["fade_expected"] = np.nan
for ch in CHEM_ORDER:
    m = (df.chemistry == ch) & df.cycle_count.notna() & df.age.notna()
    g = df[m]
    X = np.c_[g.cycle_count, np.sqrt(g.age), np.sqrt(g.cycle_count)]
    lr = LinearRegression().fit(X, g.fade)
    df.loc[m, "fade_expected"] = lr.predict(X)
    base_rows.append({"chimie": ch, "a (par cycle)": lr.coef_[0], "b (par √jour)": lr.coef_[1],
                      "c (par √cycle)": lr.coef_[2], "constante": lr.intercept_, "R²": lr.score(X, g.fade)})
R.p("\nModèle de référence par chimie : fade = a·cycles + b·√âge + c·√cycles + constante")
R.table(pd.DataFrame(base_rows).set_index("chimie"), floatfmt=".4f")
cyc_share = []
for ch, row in zip(CHEM_ORDER, base_rows):
    g = df[(df.chemistry == ch) & df.fade_expected.notna()]
    part_cal = (row["b (par √jour)"] * np.sqrt(g.age)).mean()
    part_cyc = (row["a (par cycle)"] * g.cycle_count + row["c (par √cycle)"] * np.sqrt(g.cycle_count)).mean()
    cyc_share.append(f"{ch} : calendaire {part_cal:.1f} pt, cyclage {part_cyc:.1f} pt")
R.p("Contribution moyenne au fade sur le jeu : " + " ; ".join(cyc_share))

df["excess"] = np.where(df.fade_expected > 2, df.fade / df.fade_expected, np.nan)
R.p(f"\nRatio fade observé / fade attendu (lignes où fade attendu > 2 pts, n = {df.excess.notna().sum()}) : "
    f"médiane {df.excess.median():.3f}, écart-type {df.excess.std():.3f}")


def effect(col, bins=None, labels=None, order=None):
    x = pd.cut(df[col], bins, labels=labels) if bins is not None else df[col]
    t = df.groupby(x, observed=False).agg(n=("excess", "count"), ratio_moyen=("excess", "mean"),
                                          ratio_médian=("excess", "median"),
                                          SOH_moyen=("state_of_health_pct", "mean"))
    if order is not None:
        t = t.reindex(order)
    return t


R.h("Effet de chaque facteur à chimie, cycles et âge égaux")
specs = [
    ("climate_zone", None, None, CLIMATE_ORDER),
    ("avg_ambient_temp_c", [-30, 0, 10, 20, 25, 30, 35, 40, 60], None, None),
    ("peak_temp_during_fast_charge_c", [-20, 10, 20, 30, 40, 45, 50, 90], None, None),
    ("fast_charge_ratio", [-0.01, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1.0], None, None),
    ("avg_depth_of_discharge_pct", [0, 40, 50, 60, 70, 80, 85, 90, 100], None, None),
    ("avg_state_of_charge_pct", [0, 50, 60, 70, 80, 90, 100], None, None),
    ("avg_charging_power_kw", [0, 15, 25, 35, 50, 75, 200], None, None),
    ("avg_daily_distance_km", [0, 20, 40, 60, 100, 400], None, None),
    ("charge_cycles_per_month", [0, 10, 20, 30, 40, 60], None, None),
    ("pack_capacity_kwh", [0, 55, 65, 75, 85, 101], None, None),
    ("humidity_pct", [0, 30, 50, 70, 101], None, None),
    ("altitude_m", [-1, 100, 300, 600, 4000], None, None),
    ("manufacturer", None, None, None),
    ("vehicle_model", None, None, None),
    ("bms_firmware_version", None, None, None),
    ("recall_flag", None, None, None),
    ("service_count", [-1, 0, 1, 2, 4, 20], None, None),
]
summary = []
for col, bins, labels, order in specs:
    t = effect(col, bins, labels, order)
    R.h(col, 3)
    R.table(t, floatfmt=".3f")
    valid = t[t.n >= 200]
    summary.append({"facteur": col, "écart_max_entre_modalités": valid.ratio_moyen.max() - valid.ratio_moyen.min(),
                    "modalité_la_plus_dégradante": str(valid.ratio_moyen.idxmax()),
                    "ratio_max": valid.ratio_moyen.max(), "ratio_min": valid.ratio_moyen.min()})
summ = pd.DataFrame(summary).set_index("facteur").sort_values("écart_max_entre_modalités", ascending=False)
R.h("Classement des facteurs (écart de ratio entre la meilleure et la pire modalité, n ≥ 200)", 3)
R.table(summ, floatfmt=".3f")

# ------------------------------------------------------------ par chimie
R.h("Sensibilités par chimie")
for col, bins in [("avg_ambient_temp_c", [-30, 10, 25, 35, 60]),
                  ("fast_charge_ratio", [-0.01, 0.2, 0.4, 0.6, 1.0]),
                  ("avg_depth_of_discharge_pct", [0, 50, 70, 85, 100])]:
    piv = df.pivot_table(index=pd.cut(df[col], bins), columns="chemistry", values="excess", aggfunc="mean",
                         observed=False)[CHEM_ORDER]
    R.p(f"Ratio moyen par {col} et chimie :")
    R.table(piv, floatfmt=".3f")

# ------------------------------------------------------------ interactions
R.h("Interactions")
hot = df.climate_zone.isin(["hot_arid", "tropical_humid"])
fcb = pd.cut(df.fast_charge_ratio, [-0.01, 0.2, 0.4, 0.6, 1.0])
R.p("Ratio moyen : charge rapide × zone climatique")
R.table(df.pivot_table(index=fcb, columns="climate_zone", values="excess", aggfunc="mean", observed=False)[CLIMATE_ORDER],
        floatfmt=".3f")
tb = pd.cut(df.avg_ambient_temp_c, [-30, 20, 30, 35, 60])
R.p("Ratio moyen : charge rapide × température ambiante")
R.table(df.pivot_table(index=fcb, columns=tb, values="excess", aggfunc="mean", observed=False), floatfmt=".3f")
dodb = pd.cut(df.avg_depth_of_discharge_pct, [0, 60, 80, 100])
R.p("Ratio moyen : profondeur de décharge × température ambiante")
R.table(df.pivot_table(index=dodb, columns=tb, values="excess", aggfunc="mean", observed=False), floatfmt=".3f")

# régression multiplicative sur le log du ratio, pour chiffrer les effets ensemble
d = df.dropna(subset=["excess", "avg_ambient_temp_c", "fast_charge_ratio", "avg_depth_of_discharge_pct",
                      "avg_state_of_charge_pct"]).copy()
d = d[d.excess > 0]
d["hot35"] = (d.avg_ambient_temp_c > 35).astype(float)
d["temp_above25"] = (d.avg_ambient_temp_c - 25).clip(lower=0)
d["fcr"] = d.fast_charge_ratio
d["dod_above80"] = (d.avg_depth_of_discharge_pct - 80).clip(lower=0)
d["soc"] = d.avg_state_of_charge_pct
d["fcr_x_temp_above25"] = d.fcr * d.temp_above25
cols = ["temp_above25", "fcr", "dod_above80", "soc", "fcr_x_temp_above25"]
lr = LinearRegression().fit(d[cols], np.log(d.excess))
R.p("Régression log(ratio) ~ facteurs (toutes chimies) : effet multiplicatif sur le fade")
coef = pd.DataFrame({"coef_log": lr.coef_, "effet_%": 100 * (np.exp(lr.coef_) - 1)}, index=cols)
R.table(coef, floatfmt=".4f")
R.p(f"R² {lr.score(d[cols], np.log(d.excess)):.3f} (le reste est du bruit et des effets propres à chaque batterie)")
R.p("Lecture : effet sur le fade de +1 °C au-delà de 25 °C, de +1,0 de fast_charge_ratio (de 0 à 100 % de "
    "charges rapides), de +1 point de DoD au-delà de 80 %, de +1 point de SOC moyen, et de l'interaction.")

# ------------------------------------------------------------ figures
fig, axes = plt.subplots(2, 3, figsize=(14, 7.5))
for ch in CHEM_ORDER:
    g = df[df.chemistry == ch]
    b = pd.cut(g.cycle_count, np.arange(0, 3001, 150))
    m = g.groupby(b, observed=False).state_of_health_pct.median()
    axes[0, 0].plot([iv.mid for iv in m.index], m.values, label=ch, color=CHEM_COLORS[ch], lw=2)
axes[0, 0].axhline(80, color="k", ls="--", lw=0.8)
axes[0, 0].set_xlabel("cycle_count")
axes[0, 0].set_ylabel("SOH médian")
axes[0, 0].set_title("SOH selon les cycles, par chimie")
axes[0, 0].legend()

piv_plot = piv_cal.where(cnt_cal >= 30)
for col in piv_plot.columns:
    axes[0, 1].plot([iv.mid for iv in piv_plot.index], piv_plot[col], marker="o", label=str(col))
axes[0, 1].set_xlabel("cycle_count (milieu de tranche)")
axes[0, 1].set_ylabel("fade moyen (pts)")
axes[0, 1].set_title("À cycles égaux, les batteries plus vieilles ont perdu plus")
axes[0, 1].legend(fontsize=7, title="âge")


def plot_effect(ax, col, bins, title):
    for ch in CHEM_ORDER:
        g = df[df.chemistry == ch]
        t = g.groupby(pd.cut(g[col], bins), observed=False).excess.agg(["mean", "count"])
        t = t[t["count"] >= 50]
        ax.plot([iv.mid for iv in t.index], t["mean"], marker="o", ms=3, label=ch, color=CHEM_COLORS[ch])
    ax.axhline(1, color="k", lw=0.8)
    ax.set_title(title)
    ax.set_ylabel("fade observé / attendu")


plot_effect(axes[0, 2], "avg_ambient_temp_c", np.arange(-20, 51, 5), "Température ambiante")
axes[0, 2].set_xlabel("avg_ambient_temp_c")
plot_effect(axes[1, 0], "fast_charge_ratio", np.arange(0, 1.01, 0.1), "Part de charge rapide")
axes[1, 0].set_xlabel("fast_charge_ratio")
plot_effect(axes[1, 1], "avg_depth_of_discharge_pct", np.arange(10, 101, 10), "Profondeur de décharge")
axes[1, 1].set_xlabel("avg_depth_of_discharge_pct")
axes[1, 1].legend(fontsize=7)
im_data = df.pivot_table(index=fcb, columns=tb, values="excess", aggfunc="mean", observed=False)
im = axes[1, 2].imshow(im_data.values, cmap="OrRd", aspect="auto", origin="lower")
axes[1, 2].set_xticks(range(im_data.shape[1]), [str(c) for c in im_data.columns], fontsize=7)
axes[1, 2].set_yticks(range(im_data.shape[0]), [str(c) for c in im_data.index], fontsize=7)
axes[1, 2].set_xlabel("avg_ambient_temp_c")
axes[1, 2].set_ylabel("fast_charge_ratio")
axes[1, 2].grid(False)
for i in range(im_data.shape[0]):
    for j in range(im_data.shape[1]):
        axes[1, 2].text(j, i, f"{im_data.values[i, j]:.2f}", ha="center", va="center", fontsize=8,
                        color="white" if im_data.values[i, j] > 1.07 else "black")
axes[1, 2].set_title("Interaction charge rapide × chaleur")
fig.colorbar(im, ax=axes[1, 2], shrink=0.8)
savefig(fig, "04_facteurs_degradation.png")

fig, ax = plt.subplots(figsize=(7, 4))
summ_plot = summ.sort_values("écart_max_entre_modalités")
ax.barh(summ_plot.index, summ_plot["écart_max_entre_modalités"], color="#2b6cb0")
ax.set_xlabel("écart du ratio fade observé / attendu entre modalités extrêmes")
ax.set_title("Quels facteurs comptent, à chimie, cycles et âge égaux ?")
savefig(fig, "04_classement_facteurs.png")

R.save()
