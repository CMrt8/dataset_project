"""Piste 6 : indices que les données sont générées, et leurs conséquences.

Complète les constats des scripts 01 (décimales des aberrantes, manquants),
03 (formules exactes) et 05 (bruit indépendant).

uv run python reports/scripts/06_synthetique.py
"""

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

from common import CHEM_COLORS, CHEM_ORDER, CLIMATE_ORDER, Report, load, pct, savefig, setup_plot_style

setup_plot_style()
R = Report("06_synthetique")
df = load(fill_constants=True)
bat = df.groupby("battery_id").first()

# ------------------------------------------------------------ distributions trop parfaites
R.h("Distributions uniformes et bornes nettes")
rows = []
for ch in CHEM_ORDER:
    x = bat.loc[bat.chemistry == ch, "pack_capacity_kwh"].dropna()
    lo, hi = x.min(), x.max()
    ks = stats.kstest((x - lo) / (hi - lo), "uniform")
    rows.append({"chimie": ch, "n_batteries": len(x), "min": lo, "max": hi, "KS_vs_uniforme": ks.statistic,
                 "p_value": ks.pvalue})
R.p("`pack_capacity_kwh` par chimie : chaque chimie a sa plage et la capacité y est tirée uniformément.")
R.table(pd.DataFrame(rows).set_index("chimie"), floatfmt=".3f")
R.p("→ la capacité trahit la chimie : < 55 kWh = LMO à coup sûr, > 82 kWh = NMC ou NCA. "
    "Une capacité saisie hors de la plage de la chimie choisie (ex. LFP à 95 kWh dans le front) "
    "est un cas jamais vu à l'entraînement.")
md = bat.manufacture_date.dropna()
ks = stats.kstest((md - md.min()) / (md.max() - md.min()), "uniform")
R.p(f"- `manufacture_date` uniforme entre {md.min().date()} et {md.max().date()} : KS {ks.statistic:.4f}, p = {ks.pvalue:.2f}")
R.p("- Répartitions des catégories par batterie (presque équiprobables pour climat, constructeur, modèle) :")
for c in ["chemistry", "climate_zone", "manufacturer", "vehicle_model"]:
    vc = bat[c].value_counts(normalize=True)
    R.p(f"  - {c} : " + ", ".join(f"{k} {100 * v:.1f} %" for k, v in vc.items()))

R.h("Valeurs empilées sur les bornes (écrêtage)", 3)
rows = []
for c in ["state_of_health_pct", "fast_charge_ratio", "avg_depth_of_discharge_pct", "avg_state_of_charge_pct",
          "humidity_pct", "charge_cycles_per_month", "avg_daily_distance_km", "altitude_m", "pack_capacity_kwh"]:
    x = df[c].dropna()
    rows.append({"colonne": c, "min": x.min(), "n_au_min": int((x == x.min()).sum()), "max": x.max(),
                 "n_au_max": int((x == x.max()).sum())})
R.table(pd.DataFrame(rows).set_index("colonne"), floatfmt=".4g")
R.p("Lecture : des centaines de lignes exactement à 100 % de SOH, 100 % de DoD, 0 de charge rapide, "
    "2 charges/mois, 5 % ou 100 % d'humidité : le générateur tire une loi continue puis la coupe aux bornes.")

# ------------------------------------------------------------ indépendances irréalistes
R.h("Indépendances irréalistes")
an = stats.f_oneway(*[df.loc[df.climate_zone == z, "humidity_pct"].dropna() for z in CLIMATE_ORDER])
hum = df.groupby("climate_zone").humidity_pct.agg(["mean", "std"]).reindex(CLIMATE_ORDER)
temp = df.groupby("climate_zone").avg_ambient_temp_c.agg(["mean", "std"]).reindex(CLIMATE_ORDER)
t = pd.concat([hum.add_prefix("humidité_"), temp.add_prefix("temp_")], axis=1)
R.table(t, floatfmt=".1f")
R.p(f"- L'humidité ne dépend pas du climat (ANOVA p = {an.pvalue:.2f}) : la zone « tropical_humid » est aussi "
    f"sèche que « hot_arid ». L'humidité et l'altitude sont retirées au hasard à chaque observation "
    f"(cf. script 01 : 5 % de leur variance seulement est propre à la batterie).")
R.p(f"- La température « moyenne ambiante » varie de ±{temp['std'].mean():.1f} °C (écart-type) au sein d'une même zone, "
    f"et une batterie « cold » voit jusqu'à {df.loc[df.climate_zone == 'cold', 'avg_ambient_temp_c'].max():.0f} °C.")
ct = pd.crosstab(bat.vehicle_model, bat.chemistry)
chi = stats.chi2_contingency(ct)
R.p(f"- Modèle de véhicule indépendant de la chimie (chi² p = {chi.pvalue:.2f}) et de la capacité "
    f"(capacité moyenne par modèle de {bat.groupby('vehicle_model').pack_capacity_kwh.mean().min():.1f} à "
    f"{bat.groupby('vehicle_model').pack_capacity_kwh.mean().max():.1f} kWh) : un Pickup ou un Van reçoit un pack "
    f"LMO de 40 kWh aussi souvent qu'une Compact.")
ct = pd.crosstab(bat.manufacturer, bat.chemistry)
R.p(f"- Constructeur indépendant de la chimie : chi² p = {stats.chi2_contingency(ct).pvalue:.2f}")
R.p(f"- Corrélation entre la tension moyenne et le SOH : {df[['voltage_avg_v', 'state_of_health_pct']].corr().iloc[0, 1]:.3f} ; "
    f"courant moyen et SOH : {df[['current_avg_a', 'state_of_health_pct']].corr().iloc[0, 1]:.3f}")

# ------------------------------------------------------------ séries temporelles impossibles
R.h("Séries temporelles physiquement impossibles")
d = df.dropna(subset=["battery_age_days"]).sort_values(["battery_id", "battery_age_days"])
dc = d.groupby("battery_id").cycle_count.diff()
ds = d.groupby("battery_id").state_of_health_pct.diff()
dserv = d.groupby("battery_id").service_count.diff()
R.p(f"- cycle_count (cumulé) qui baisse entre deux observations : {pct((dc < 0).mean())} des transitions ; "
    f"baisse médiane quand ça arrive : {-dc[dc < 0].median():.0f} cycles")
R.p(f"- service_count (cumulé) qui baisse : {pct((dserv < 0).mean())} des transitions")
R.p(f"- SOH qui remonte : {pct((ds > 0).mean())} des transitions ; de plus de 2 points : {pct((ds > 2).mean())}")
fw = d.groupby("battery_id").bms_firmware_version.apply(lambda s: s.dropna().nunique())
R.p(f"- Firmware BMS : {fw.median():.0f} versions différentes par batterie en médiane (sur ~19 observations)")
R.p("→ chaque ligne est générée à partir des traits de la batterie et de l'âge, avec un bruit propre, "
    "sans mémoire de l'observation précédente. Les « trajectoires » ne sont pas des séries temporelles réelles.")

# ------------------------------------------------------------ récapitulatif
R.h("Récapitulatif des empreintes du générateur")
recap = pd.DataFrame([
    ("capacity_fade_pct = 100 − SOH, à 1e-14 près", "03"),
    ("internal_resistance = R0(chimie) × exp(k × fade) × bruit log-normal ~14 %", "03"),
    ("total_energy_throughput = cycles × capacité × U(0,85 ; 1,00)", "03"),
    ("charge_time = capacité × DoD / puissance × 60 × bruit ~6 %", "03"),
    ("peak_temp = ambiante + 18,9 × fast_charge_ratio + bruit 2,7 °C", "03"),
    ("degradation_category = seuils 70 / 80 sur le SOH (+ chaleur entre 80 et 90)", "02"),
    ("failure_risk_label ≈ seuils ~79 / ~86 sur le SOH (95 %)", "02"),
    ("Valeurs aberrantes injectées identifiables à leurs 11–17 décimales", "01"),
    ("Manquants indépendants de tout (corrélation entre indicateurs < 0,014)", "01"),
    ("Capacité uniforme dans une plage propre à chaque chimie", "06"),
    ("Humidité et altitude indépendantes du climat et de la batterie", "06"),
    ("Compteurs cumulés qui baissent, firmware qui change au hasard", "01 / 06"),
    ("Bruit de SOH indépendant à chaque observation (~0,85 pt)", "05"),
], columns=["empreinte", "script"])
R.table(recap, index=False)

# ------------------------------------------------------------ figures
fig, axes = plt.subplots(1, 3, figsize=(14, 3.6))
for ch in CHEM_ORDER:
    axes[0].hist(bat.loc[bat.chemistry == ch, "pack_capacity_kwh"].dropna(), bins=np.arange(40, 101, 1.5),
                 alpha=0.6, label=ch, color=CHEM_COLORS[ch])
axes[0].set_xlabel("pack_capacity_kwh (une valeur par batterie)")
axes[0].set_title("Capacité : 4 blocs uniformes")
axes[0].legend()
data = [df.loc[df.climate_zone == z, "humidity_pct"].dropna() for z in CLIMATE_ORDER]
axes[1].boxplot(data, tick_labels=CLIMATE_ORDER, showfliers=False)
axes[1].set_title("Humidité : identique dans tous les climats")
axes[1].tick_params(axis="x", labelsize=7)
axes[1].set_ylabel("humidity_pct")
x = df.state_of_health_pct
axes[2].hist(x, bins=np.arange(55, 100.26, 0.25), color="#2f855a")
axes[2].set_yscale("log")
axes[2].set_xlabel("state_of_health_pct")
axes[2].set_title("SOH : pics aux bornes 55 et 100 (échelle log)")
savefig(fig, "06_empreintes_synthetiques.png")

R.save()
