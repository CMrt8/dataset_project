"""SNL : à protocole fixé, les N premiers cycles expliquent-ils l'écart d'une cellule à ses réplicats ?

Cible : log(durée) − log(médiane des réplicats du même protocole), pour les cellules qui ont au moins un réplicat.
Corrélation de Spearman de chaque feature précoce avec ce résidu, puis ridge / forêt en validation croisée
(leave-one-out) : la prédiction finale est médiane des réplicats × exp(résidu prédit).
"""
import sys; sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
from bl_common import *
import numpy as np, pandas as pd, pickle, warnings
from scipy.stats import spearmanr
from sklearn.linear_model import RidgeCV
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.model_selection import LeaveOneOut, cross_val_predict
warnings.filterwarnings("ignore")
from bl_03_early_life import features, E, labels, REFS  # réutilise l'extraction de features (le module tourne ses calculs à l'import : ~1 min)

cells_l = [c for c in E if c + ".pkl" in labels]
y = np.array([labels[c + ".pkl"] for c in cells_l], float); ly = np.log(y)
proto = np.array([f"{E[c]['meta']['chem']}_{E[c]['meta']['temp_c']}_{E[c]['meta']['soc_lo']}-{E[c]['meta']['soc_hi']}_{E[c]['meta']['c_dis']}" for c in cells_l])
chem = np.array([E[c]["meta"]["chem"] for c in cells_l])
rep = np.full(len(y), np.nan)
for i in range(len(y)):
    same = [j for j in range(len(y)) if j != i and proto[j] == proto[i]]
    if same: rep[i] = np.median(ly[same])
keep = np.isfinite(rep); resid = ly - rep
print(f"{keep.sum()} cellules avec réplicat sur {len(y)} ; MAPE des réplicats seuls : {100 * np.abs(np.exp(rep[keep]) - y[keep]).mean() / 1:.0f} cycles,",
      f"{100 * (np.abs(np.exp(rep[keep]) - y[keep]) / y[keep]).mean():.1f} %  (sd du résidu log : {resid[keep].std():.2f})")
EARLY = ["q1_nom", "ce_mean", "temp_mean", "dur_mean", "soh_N", "soh_min", "dq_1_N", "slope", "curv", "logvar_dq", "logmin_dq"]
lines = ["# SNL : résidu au protocole expliqué par les N premiers cycles", "",
         f"{keep.sum()} cellules avec au moins un réplicat. Réplicats seuls : MAPE {100 * (np.abs(np.exp(rep[keep]) - y[keep]) / y[keep]).mean():.1f} %.", ""]
out = {}
for N in (5, 10, 20, 50, 100):
    X = pd.DataFrame([features(c, N) for c in cells_l])[EARLY]; Xk = X[keep]; rk = resid[keep]
    sp = {f: spearmanr(Xk[f], rk, nan_policy="omit")[0] for f in EARLY if Xk[f].notna().sum() > 5}
    ridge = make_pipeline(SimpleImputer(keep_empty_features=True), StandardScaler(), RidgeCV(alphas=np.logspace(-1, 3, 20)))
    forest = make_pipeline(SimpleImputer(keep_empty_features=True), ExtraTreesRegressor(n_estimators=500, min_samples_leaf=3, random_state=0))
    row = {}
    for name, m in (("ridge", ridge), ("forêt", forest)):
        pr = cross_val_predict(m, Xk.values, rk, cv=LeaveOneOut())
        pred = np.exp(rep[keep] + pr); row[name] = 100 * (np.abs(pred - y[keep]) / y[keep]).mean()
        row[name + " r(résidu)"] = np.corrcoef(pr, rk)[0, 1]
    # même chose par chimie, forêt seulement
    for ch in ("NCA", "NMC"):
        mk = chem[keep] == ch
        pr = cross_val_predict(forest, Xk.values[mk], rk[mk], cv=LeaveOneOut())
        row[f"forêt {ch}"] = 100 * (np.abs(np.exp(rep[keep][mk] + pr) - y[keep][mk]) / y[keep][mk]).mean()
        row[f"réplicats {ch}"] = 100 * (np.abs(np.exp(rep[keep][mk]) - y[keep][mk]) / y[keep][mk]).mean()
    out[N] = row
    lines += [f"## N = {N}", "", "Spearman feature ↔ résidu : " + ", ".join(f"{k} {v:+.2f}" for k, v in sorted(sp.items(), key=lambda kv: -abs(kv[1]))), ""]
T = pd.DataFrame(out).T.round(2)
lines += ["## MAPE % (réplicats × exp(résidu prédit)), leave-one-out", "", "```", T.to_string(), "```"]
(ROOT / "reports/results/bl_04_residu_protocole.md").write_text("\n".join(lines)); print("\n".join(lines))
