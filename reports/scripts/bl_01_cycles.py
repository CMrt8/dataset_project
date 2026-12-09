"""SNL : une ligne par cycle et par cellule (capacité de décharge, SOH, température, résistance), + figure des trajectoires.

Sortie : raw_data/batterylife/derived/snl_cycles.csv (hors git), reports/figures/bl_01_trajectoires_snl.png,
reports/results/bl_01_cycles.md
"""
import sys; sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
from bl_common import *
import numpy as np, pandas as pd, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt

labels = load_labels()
rows, meta = [], []
for p in cells():
    d = load_pickle(p); nm = parse_name(p)
    meta.append(dict(cell=p.stem, **nm, nominal_ah=d["nominal_capacity_in_Ah"], n_cycles=len(d["cycle_data"]),
                     label=labels.get(p.name), **{k: d[k] for k in d if k not in ("cycle_data", "cell_id") and not isinstance(d[k], (list, dict))}))
    for c in d["cycle_data"]:
        q = np.asarray(c["discharge_capacity_in_Ah"], float); t = np.asarray(c["time_in_s"], float)
        T = c.get("temperature_in_C"); R = c.get("internal_resistance_in_ohm")
        rows.append(dict(cell=p.stem, cycle=c["cycle_number"], q_dis=np.nanmax(q) if q.size else np.nan,
                         dur_h=(t[-1] - t[0]) / 3600 if t.size else np.nan,
                         temp_mean=np.nanmean(T) if isinstance(T, list) and T else (T if isinstance(T, (int, float)) else np.nan),
                         r_int=np.nanmean(R) if isinstance(R, list) and R else (R if isinstance(R, (int, float)) else np.nan)))
M = pd.DataFrame(meta); C = pd.DataFrame(rows).merge(M[["cell", "chem", "temp_c", "nominal_ah", "c_dis", "soc_lo", "soc_hi"]], on="cell")
C["soh"] = 100 * C.q_dis / C.nominal_ah
out = BL / "derived"; out.mkdir(exist_ok=True); C.to_csv(out / "snl_cycles.csv", index=False); M.to_csv(out / "snl_cells.csv", index=False)

# premier passage sous 80 % (SOH lissé sur 5 cycles pour ignorer les cycles de caractérisation)
def eol(g):
    s = g.sort_values("cycle"); sm = s.soh.rolling(5, center=True, min_periods=1).median()
    under = s.cycle[sm <= 80]; return under.iloc[0] if len(under) else np.nan
M = M.merge(C.groupby("cell").apply(eol, include_groups=False).rename("eol80_cycle"), on="cell")
M["soh_last"] = C.sort_values("cycle").groupby("cell").soh.apply(lambda s: s.tail(5).median()).values

pd.set_option("display.width", 220); pd.set_option("display.max_columns", 30)
lines = ["# SNL (Sandia) : cycles et trajectoires", "", f"{len(M)} cellules, {len(C)} cycles. Métadonnées constantes (hors nom) :",
         "", "```", M.drop(columns=["cell"]).describe(include="all").T.to_string(), "```", "",
         "## Par cellule", "", "```", M[["cell", "chem", "temp_c", "c_dis", "soc_lo", "soc_hi", "nominal_ah", "n_cycles", "label", "eol80_cycle", "soh_last"]].sort_values(["chem", "temp_c", "c_dis"]).round(1).to_string(index=False), "```", "",
         "## Par chimie", "", "```", M.groupby("chem").agg(n=("cell", "size"), cycles_med=("n_cycles", "median"), label_med=("label", "median"), eol80_n=("eol80_cycle", "count"), eol80_med=("eol80_cycle", "median")).to_string(), "```"]
(ROOT / "reports/results/bl_01_cycles.md").write_text("\n".join(lines))
print("\n".join(lines[-20:]))
print("\nlabel vs eol80 (corr) :", M[["label", "eol80_cycle"]].corr().iloc[0, 1].round(3), "| label - eol80 médiane :", (M.label - M.eol80_cycle).median())

fig, axes = plt.subplots(1, 3, figsize=(16, 5), sharey=True)
for ax, chem in zip(axes, ["LFP", "NCA", "NMC"]):
    for cell, g in C[C.chem == chem].groupby("cell"):
        g = g.sort_values("cycle"); ax.plot(g.cycle, g.soh, lw=0.7, alpha=0.8, color={15: "tab:blue", 25: "tab:green", 35: "tab:red"}[g.temp_c.iloc[0]])
    ax.axhline(80, color="k", ls="--", lw=0.8); ax.set_title(f"{chem} ({(M.chem == chem).sum()} cellules)"); ax.set_xlabel("cycle"); ax.set_ylim(40, 110)
axes[0].set_ylabel("SOH % (capacité déchargée / nominale)")
fig.suptitle("SNL : bleu 15 °C, vert 25 °C, rouge 35 °C"); fig.tight_layout(); fig.savefig(ROOT / "reports/figures/bl_01_trajectoires_snl.png", dpi=120)
