"""Piste 2 : les quatre cibles, leurs distributions et leur cohérence.

uv run python reports/scripts/02_cibles.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.tree import DecisionTreeClassifier, export_text

from common import (CHEM_COLORS, CHEM_ORDER, DEG_ORDER, RISK_ORDER, Report, load, pct,
                    savefig, setup_plot_style)

setup_plot_style()
R = Report("02_cibles")
df = load(fill_constants=True)
soh = df.state_of_health_pct
rul = df.remaining_useful_life_cycles

# ------------------------------------------------------------ distributions
R.h("Distributions")
desc = df[["state_of_health_pct", "remaining_useful_life_cycles"]].describe(
    percentiles=[0.01, 0.05, 0.25, 0.5, 0.75, 0.95, 0.99]).T
desc["asymétrie"] = [soh.skew(), rul.skew()]
R.table(desc, floatfmt=".2f")
R.p(f"- SOH = 100 exactement : {(soh == 100).sum()} lignes ({pct((soh == 100).mean())}) ; "
    f"SOH = 55 (plancher) : {(soh == 55).sum()}")
R.p(f"- SOH ≤ 80 % (fin de vie usuelle) : {pct((soh <= 80).mean())} des lignes ; "
    f"batteries passées au moins une fois sous 80 % : {df[soh <= 80].battery_id.nunique()} / {df.battery_id.nunique()}")
R.p(f"- RUL = 0 : {(rul == 0).sum()} lignes ({pct((rul == 0).mean())})")

R.p("\nSOH et RUL par chimie :")
by_chem = df.groupby("chemistry")[["state_of_health_pct", "remaining_useful_life_cycles"]].agg(
    ["mean", "median", "std"]).reindex(CHEM_ORDER)
by_chem.columns = [f"{'SOH' if a.startswith('state') else 'RUL'}_{b}" for a, b in by_chem.columns]
R.table(by_chem, floatfmt=".1f")

R.h("Classes", 3)
for t, order in [("degradation_category", DEG_ORDER), ("failure_risk_label", RISK_ORDER)]:
    vc = df[t].value_counts().reindex(order)
    R.table(pd.DataFrame({"n": vc, "%": 100 * vc / len(df)}), floatfmt=".2f")
    per_batt = df.groupby("battery_id")[t].agg(lambda s: order[max(order.index(v) for v in s)])
    R.p(f"Pire classe atteinte par batterie ({t}) : "
        + ", ".join(f"{k} {v}" for k, v in per_batt.value_counts().reindex(order).items()))
    R.p()

# ------------------------------------------------------------ liens
R.h("Liens entre cibles")
rho = stats.spearmanr(soh, rul).statistic
R.p(f"- Corrélation de Spearman SOH–RUL : {rho:.3f} (Pearson {np.corrcoef(soh, rul)[0, 1]:.3f})")
for ch in CHEM_ORDER:
    m = df.chemistry == ch
    R.p(f"  - {ch} : Spearman {stats.spearmanr(soh[m], rul[m]).statistic:.3f}")
R.p()
R.p("Catégorie de dégradation × risque de panne (effectifs) :")
R.table(pd.crosstab(df.degradation_category, df.failure_risk_label).reindex(index=DEG_ORDER, columns=RISK_ORDER))
R.p(f"- V de Cramér : {stats.contingency.association(pd.crosstab(df.degradation_category, df.failure_risk_label).values, method='cramer'):.3f}")

bins = [54.99, 70, 75, 80, 82, 85, 88, 90, 95, 100]
sb = pd.cut(soh, bins)
R.p("\nPar tranche de SOH : part de RUL = 0, catégorie et risque (% en ligne) :")
tab = pd.concat([
    sb.value_counts().sort_index().rename("n"),
    df.groupby(sb, observed=False).remaining_useful_life_cycles.apply(lambda s: 100 * (s == 0).mean()).rename("RUL=0_%"),
    df.groupby(sb, observed=False).remaining_useful_life_cycles.median().rename("RUL_médian"),
    pd.crosstab(sb, df.degradation_category, normalize="index").reindex(columns=DEG_ORDER).mul(100),
    pd.crosstab(sb, df.failure_risk_label, normalize="index").reindex(columns=RISK_ORDER).mul(100),
], axis=1)
tab.index.name = "SOH"
R.table(tab, floatfmt=".1f")

# ------------------------------------------------------------ cohérence
R.h("Cohérence des cibles")
R.h("degradation_category est une règle sur le SOH", 3)
rng = df.groupby("degradation_category").state_of_health_pct.agg(["min", "max", "count"]).reindex(DEG_ORDER)
R.table(rng, floatfmt=".2f")
rule = np.select([soh < 70, soh <= 80], ["Critical", "Accelerated"], "Normal")
agree = (rule == df.degradation_category)
R.p(f"- Règle « Critical si SOH < 70, Accelerated si 70 ≤ SOH ≤ 80, Normal sinon » : "
    f"{pct(agree.mean(), 2)} d'accord")
dis = df[~agree]
R.p(f"- Désaccords : {len(dis)} lignes, toutes Accelerated au lieu de Normal : "
    f"{(dis.degradation_category == 'Accelerated').mean():.3f} ; SOH entre "
    f"{dis.state_of_health_pct.min()} et {dis.state_of_health_pct.max()}")
band = df[(soh > 80) & (soh <= 90)]
R.p(f"- Dans la tranche 80 < SOH ≤ 90 ({len(band)} lignes), part Accelerated : "
    f"{pct((band.degradation_category == 'Accelerated').mean())}. Elle dépend de la chaleur :")
t = pd.concat([
    pd.crosstab(pd.cut(band.peak_temp_during_fast_charge_c, [-50, 35, 40, 43, 45, 47, 50, 200]),
                band.degradation_category, normalize="index")["Accelerated"].mul(100).rename("%Acc_selon_pic_temp"),
], axis=1)
R.table(t, floatfmt=".1f")
t2 = pd.crosstab(pd.cut(band.avg_ambient_temp_c, [-50, 25, 30, 35, 40, 45, 200]),
                 band.degradation_category, normalize="index")["Accelerated"].mul(100).rename("%Acc_selon_temp_ambiante")
R.table(t2, floatfmt=".1f")
t3 = pd.crosstab(pd.cut(band.fast_charge_ratio, [-0.01, 0.2, 0.4, 0.6, 0.8, 1]),
                 band.degradation_category, normalize="index")["Accelerated"].mul(100).rename("%Acc_selon_charge_rapide")
R.table(t3, floatfmt=".1f")
R.p("→ « Accelerated » au-dessus de 80 % = batterie entre 80 et 90 % de SOH ET exposée à la chaleur "
    "(pic de charge rapide au-delà de ~45 °C, ambiance > 35 °C). Le reste de la catégorie est un seuillage du SOH.")

R.h("failure_risk_label : surtout le SOH, plus le RUL et la résistance", 3)
rr = df.groupby("failure_risk_label").state_of_health_pct.agg(["min", "median", "max"]).reindex(RISK_ORDER)
R.table(rr, floatfmt=".2f")
feats_sets = {
    "SOH seul": ["state_of_health_pct"],
    "SOH + RUL": ["state_of_health_pct", "remaining_useful_life_cycles"],
    "SOH + RUL + résistance": ["state_of_health_pct", "remaining_useful_life_cycles", "internal_resistance_mohm"],
}
rows = []
for name, cols in feats_sets.items():
    row = {"variables": name}
    for depth in [2, 4, 8]:
        X = df[cols].fillna(-1)
        clf = DecisionTreeClassifier(max_depth=depth, min_samples_leaf=30, random_state=0).fit(X, df.failure_risk_label)
        row[f"profondeur_{depth}"] = clf.score(X, df.failure_risk_label)
    rows.append(row)
R.p("Accuracy d'un arbre de décision ajusté sur tout le jeu (mesure à quel point le label est une fonction de ces variables) :")
R.table(pd.DataFrame(rows).set_index("variables"), floatfmt=".3f")
clf = DecisionTreeClassifier(max_depth=2, min_samples_leaf=30, random_state=0).fit(df[["state_of_health_pct"]], df.failure_risk_label)
R.p("Arbre de profondeur 2 sur le SOH seul :")
R.p("```\n" + export_text(clf, feature_names=["SOH"]) + "```")
mid = df[(soh > 78.5) & (soh < 88.5)]
R.p(f"- Zone ambiguë 78,5 < SOH < 88,5 : {len(mid)} lignes ; mélange "
    + ", ".join(f"{k} {pct(v)}" for k, v in mid.failure_risk_label.value_counts(normalize=True).reindex(RISK_ORDER).items()))

R.h("RUL et SOH : incohérences", 3)
a = ((soh > 80) & (rul == 0))
b = ((soh < 80) & (rul > 0))
R.p(f"- SOH > 80 % mais RUL = 0 : {a.sum()} lignes ({pct(a.mean())}) ; dont SOH > 85 % : {((soh > 85) & (rul == 0)).sum()}, "
    f"SOH > 90 % : {((soh > 90) & (rul == 0)).sum()}")
R.p(f"- SOH < 80 % mais RUL > 0 : {b.sum()} lignes ; RUL max dans ce cas : {rul[b].max()}")
R.p(f"- SOH > 95 % : RUL de {rul[soh > 95].min()} à {rul[soh > 95].max()} (médiane {rul[soh > 95].median():.0f})")
pos = df[(rul > 0)].copy()
pos["total"] = pos.remaining_useful_life_cycles + pos.cycle_count
g = pos.groupby("battery_id").total
cv_tot = (g.std() / g.mean())
g2 = pos.groupby("battery_id").remaining_useful_life_cycles
R.p(f"- Pour une même batterie (lignes RUL > 0), RUL + cycle_count est à peu près constant : "
    f"coefficient de variation médian {cv_tot.median():.3f} (contre {(g2.std() / g2.mean()).median():.3f} pour le RUL seul)")
R.p("  → le RUL ressemble à « durée de vie totale propre à la batterie − cycles déjà faits », avec un bruit "
    "multiplicatif d'environ 15–20 % à chaque observation. Ce bruit plafonne ce qu'un modèle peut atteindre.")
# corrélation partielle : à SOH égal, la chimie fixe l'échelle du RUL
R.p("\nRUL médian par chimie et tranche de SOH :")
R.table(df.pivot_table(index=pd.cut(soh, [80, 85, 90, 95, 100]), columns="chemistry",
                       values="remaining_useful_life_cycles", aggfunc="median", observed=False)[CHEM_ORDER],
        floatfmt=".0f")

R.h("Stabilité des labels dans le temps", 3)
d = df.dropna(subset=["battery_age_days"]).sort_values(["battery_id", "battery_age_days"])
for t, order in [("degradation_category", DEG_ORDER), ("failure_risk_label", RISK_ORDER)]:
    code = d[t].map({k: i for i, k in enumerate(order)})
    diff = code.groupby(d.battery_id).diff().dropna()
    R.p(f"- {t} : transitions vers une classe meilleure (ex. High → Low) entre deux observations successives : "
        f"{(diff < 0).sum()} ({pct((diff < 0).mean())} des transitions), vers une classe pire : {(diff > 0).sum()}")

# ------------------------------------------------------------ figures
fig, axes = plt.subplots(1, 2, figsize=(12, 3.8))
for ch in CHEM_ORDER:
    axes[0].hist(soh[df.chemistry == ch], bins=np.arange(55, 100.5, 1), histtype="step", lw=1.6,
                 label=ch, color=CHEM_COLORS[ch])
axes[0].axvline(80, color="k", ls="--", lw=0.8)
axes[0].set_xlabel("state_of_health_pct")
axes[0].set_title("SOH par chimie (pointillé : 80 %)")
axes[0].legend()
for ch in CHEM_ORDER:
    axes[1].hist(rul[df.chemistry == ch], bins=60, histtype="step", lw=1.6, label=ch, color=CHEM_COLORS[ch])
axes[1].set_xlabel("remaining_useful_life_cycles")
axes[1].set_title("RUL par chimie")
savefig(fig, "02_distributions_soh_rul.png")

fig, ax = plt.subplots(figsize=(7.5, 4.8))
colors = {"Normal": "#2b6cb0", "Accelerated": "#dd6b20", "Critical": "#c53030"}
sample = df.sample(12000, random_state=0)
for cat in DEG_ORDER:
    m = sample.degradation_category == cat
    ax.scatter(sample.state_of_health_pct[m], sample.remaining_useful_life_cycles[m], s=4, alpha=0.5,
               label=cat, color=colors[cat])
for x in (70, 80, 90):
    ax.axvline(x, color="k", ls=":", lw=0.8)
ax.set_xlabel("state_of_health_pct")
ax.set_ylabel("remaining_useful_life_cycles")
ax.set_title("SOH vs RUL, coloré par degradation_category (échantillon de 12 000)")
ax.legend(markerscale=4)
savefig(fig, "02_soh_vs_rul.png")

fig, axes = plt.subplots(1, 2, figsize=(12, 3.8))
sb2 = pd.cut(soh, np.arange(55, 101, 2.5))
for ax, t, order, cmap in [(axes[0], "degradation_category", DEG_ORDER, ["#2b6cb0", "#dd6b20", "#c53030"]),
                           (axes[1], "failure_risk_label", RISK_ORDER, ["#2f855a", "#dd6b20", "#c53030"])]:
    ct = pd.crosstab(sb2, df[t], normalize="index").reindex(columns=order)
    ct.index = [f"{iv.left:.0f}" for iv in ct.index]
    ct.plot.bar(stacked=True, ax=ax, color=cmap, width=0.9)
    ax.set_xlabel("SOH (borne basse de la tranche de 2,5 pts)")
    ax.set_ylabel("part")
    ax.set_title(f"{t} selon le SOH")
    ax.legend(loc="lower left", fontsize=8)
savefig(fig, "02_classes_selon_soh.png")

R.save()
