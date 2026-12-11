"""SNL : résumé des 100 premiers cycles de chaque cellule, pour la prédiction précoce de durée de vie.

Par cycle (1..100) : capacité déchargée, capacité chargée, température moyenne, durée.
Courbe Q(V) de décharge interpolée sur une grille de tension pour les cycles de référence (feature de
Severson et al. 2019 : variance de ΔQ(V) entre deux cycles). Sortie : raw_data/batterylife/derived/snl_early.pkl
"""
import sys; sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
from bl_common import *
import numpy as np, pickle

NMAX = 100; REF_CYCLES = (2, 3, 5, 10, 20, 30, 50, 75, 100); NV = 200
out = {}
for p in cells():
    d = load_pickle(p); vmin, vmax = d["min_voltage_limit_in_V"], d["max_voltage_limit_in_V"]
    grid = np.linspace(vmin, vmax, NV)
    per = []; qv = {}
    for c in d["cycle_data"][:NMAX]:
        I = np.asarray(c["current_in_A"], float); V = np.asarray(c["voltage_in_V"], float)
        Qd = np.asarray(c["discharge_capacity_in_Ah"], float); Qc = np.asarray(c["charge_capacity_in_Ah"], float)
        t = np.asarray(c["time_in_s"], float); T = c.get("temperature_in_C")
        T = np.asarray(T, float) if isinstance(T, list) and T else np.array([np.nan])
        per.append(dict(cycle=c["cycle_number"], q_dis=np.nanmax(Qd), q_chg=np.nanmax(Qc), temp=np.nanmean(T),
                        dur_h=(t[-1] - t[0]) / 3600, i_dis_mean=np.nanmean(I[I < 0]) if (I < 0).any() else np.nan))
        if c["cycle_number"] in REF_CYCLES:
            m = I < 0                      # phase de décharge
            if m.sum() >= 5:
                v, q = V[m], Qd[m]; o = np.argsort(v)
                qv[c["cycle_number"]] = np.interp(grid, v[o], q[o], left=np.nan, right=np.nan)
    out[p.stem] = dict(meta=parse_name(p), nominal_ah=d["nominal_capacity_in_Ah"], per_cycle=per, qv=qv, grid=grid)
    print(p.stem, len(per), "cycles ;", "I min/max", round(float(np.min(I)), 2), round(float(np.max(I)), 2), "; Q(V) :", sorted(qv))
with open(BL / "derived" / "snl_early.pkl", "wb") as fh: pickle.dump(out, fh)
