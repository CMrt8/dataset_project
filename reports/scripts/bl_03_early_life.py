"""SNL : prédire la durée de vie (cycles avant 80 %) à partir des N premiers cycles.

Cible : étiquette BatteryLife (52 cellules étiquetées ; les 9 LFP censurées sont exclues). Modèles en log(durée).
  médiane      : durée médiane des autres cellules
  réplicats    : médiane des autres cellules du même protocole (chimie, T, fenêtre SOC, régime), sans historique
  meta ridge   : chimie, température, régime, fenêtre SOC, capacité nominale, sans historique
  +N ridge     : meta + résumé des N premiers cycles (SOH normalisé, pente, courbure, rendement coulombique,
                 température, durée, variance de ΔQ(V) entre le cycle N et le cycle 2)
  +N forêt     : mêmes features, ExtraTrees
Validation : 5 plis répétés 10 fois, MAPE (métrique du benchmark) et MAE en cycles.
"""
import sys; sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
from bl_common import *
import numpy as np, pandas as pd, pickle, warnings
from sklearn.linear_model import RidgeCV
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.model_selection import RepeatedKFold
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
warnings.filterwarnings("ignore")

E = pickle.load(open(BL / "derived" / "snl_early.pkl", "rb")); labels = load_labels()
NS = [1, 5, 10, 20, 50, 100]; REFS = [2, 3, 5, 10, 20, 30, 50, 75, 100]

def features(cell, N):
    e = E[cell]; m = e["meta"]; pc = pd.DataFrame(e["per_cycle"]).set_index("cycle")
    f = dict(temp_c=m["temp_c"], c_dis=m["c_dis"], soc_win=m["soc_hi"] - m["soc_lo"], nominal=e["nominal_ah"],
             **{f"chem_{c}": float(m["chem"] == c) for c in ("LFP", "NCA", "NMC")})
    h = pc.loc[:N]; q0 = pc.q_dis.loc[2:6].median() if N >= 2 else pc.q_dis.loc[1]
    soh = h.q_dis / q0
    f.update(q1_nom=pc.q_dis.loc[1] / e["nominal_ah"], ce_mean=(h.q_dis / h.q_chg).mean(), temp_mean=h.temp.mean(),
             dur_mean=h.dur_h.mean(), soh_N=soh.iloc[-1], soh_min=soh.loc[2:].min() if N >= 2 else np.nan,
             dq_1_N=(h.q_dis.iloc[-1] - h.q_dis.iloc[0]) / q0)
    if N >= 5:
        x = np.asarray(h.index[1:], float); y = soh.values[1:]
        f["slope"] = np.polyfit(x, y, 1)[0] * 100; f["curv"] = np.polyfit(x, y, 2)[0] * 1e4
        ref = max(r for r in REFS if r <= N); qv = e["qv"]
        if 2 in qv and ref in qv and ref > 2:
            dq = qv[ref] - qv[2]; dq = dq[np.isfinite(dq)]
            f["logvar_dq"] = np.log10(np.var(dq) + 1e-12); f["logmin_dq"] = np.log10(abs(dq.min()) + 1e-9)
    return f

cells_l = [c for c in E if c + ".pkl" in labels]
y = np.array([labels[c + ".pkl"] for c in cells_l], float); ly = np.log(y)
META = ["temp_c", "c_dis", "soc_win", "nominal", "chem_LFP", "chem_NCA", "chem_NMC"]
proto = [f"{E[c]['meta']['chem']}_{E[c]['meta']['temp_c']}_{E[c]['meta']['soc_lo']}-{E[c]['meta']['soc_hi']}_{E[c]['meta']['c_dis']}" for c in cells_l]
chem = [E[c]["meta"]["chem"] for c in cells_l]

def ridge(): return make_pipeline(SimpleImputer(keep_empty_features=True), StandardScaler(), RidgeCV(alphas=np.logspace(-2, 3, 30)))
def forest(): return make_pipeline(SimpleImputer(keep_empty_features=True), ExtraTreesRegressor(n_estimators=500, min_samples_leaf=2, random_state=0))

def cv_pred(model_fn, X):
    P = np.zeros((10, len(y)))
    for k, (tr, te) in enumerate(RepeatedKFold(n_splits=5, n_repeats=10, random_state=0).split(X)):
        P[k // 5, te] = model_fn().fit(X[tr], ly[tr]).predict(X[te])
    return np.exp(P)

def scores(P):  # P : (repeats, n) ou (n,)
    P = np.atleast_2d(P); ape = np.abs(P - y) / y; ae = np.abs(P - y)
    return dict(MAPE=100 * ape.mean(), MAE=ae.mean(), MAPE_sd=100 * ape.mean(axis=1).std())

# baselines sans historique
med = np.array([np.exp(np.median(np.delete(ly, i))) for i in range(len(y))])
rep = []
for i in range(len(y)):
    same = [j for j in range(len(y)) if j != i and proto[j] == proto[i]]
    if not same: same = [j for j in range(len(y)) if j != i and chem[j] == chem[i] and E[cells_l[j]]["meta"]["temp_c"] == E[cells_l[i]]["meta"]["temp_c"]]
    if not same: same = [j for j in range(len(y)) if j != i and chem[j] == chem[i]]
    rep.append(np.exp(np.median(ly[same])))
rep = np.array(rep)
Xm = pd.DataFrame([features(c, 1) for c in cells_l])[META].values
res = {"médiane": scores(med), "réplicats": scores(rep), "meta ridge": scores(cv_pred(ridge, Xm))}
per_N = {}; PF = {}
for N in NS:
    X = pd.DataFrame([features(c, N) for c in cells_l]); cols = list(X.columns)
    pr = cv_pred(ridge, X.values); pf = cv_pred(forest, X.values); PF[N] = pf
    per_N[N] = {"+N ridge": scores(pr), "+N forêt": scores(pf), "n_features": len(cols)}
    # importance des features de la forêt (entraînée sur tout, indicatif)
    imp = pd.Series(forest().fit(X.values, ly)[-1].feature_importances_, index=cols).sort_values(ascending=False)
    per_N[N]["top"] = ", ".join(f"{k} {v:.2f}" for k, v in imp.head(5).items())

pd.set_option("display.width", 200)
base = pd.DataFrame(res).T.round(1)
tab = pd.DataFrame({N: {"ridge MAPE %": per_N[N]["+N ridge"]["MAPE"], "ridge MAE": per_N[N]["+N ridge"]["MAE"],
                        "forêt MAPE %": per_N[N]["+N forêt"]["MAPE"], "forêt MAE": per_N[N]["+N forêt"]["MAE"], "features": per_N[N]["n_features"]} for N in NS}).round(1)
ape100 = np.abs(PF[100] - y) / y
chem_tab = pd.DataFrame({ch: dict(n=sum(c == ch for c in chem), MAPE=100 * ape100[:, [i for i in range(len(y)) if chem[i] == ch]].mean(),
                                  vie_med=np.median(y[[i for i in range(len(y)) if chem[i] == ch]])) for ch in ("LFP", "NCA", "NMC")}).T.round(1)
lines = ["# SNL : durée de vie prédite depuis les N premiers cycles", "", f"{len(y)} cellules étiquetées, durée médiane {np.median(y):.0f} cycles (min {y.min():.0f}, max {y.max():.0f}). 5 plis × 10 répétitions.", "",
         "## Sans historique", "", "```", base.to_string(), "```", "", "## Avec les N premiers cycles", "", "```", tab.to_string(), "```", "",
         "Features les plus utilisées (forêt) :", ""] + [f"- N = {N} : {per_N[N]['top']}" for N in NS] + ["", "## Forêt, N = 100, par chimie", "", "```", chem_tab.to_string(), "```"]
(ROOT / "reports/results/bl_03_early_life.md").write_text("\n".join(lines)); print("\n".join(lines))

fig, ax = plt.subplots(figsize=(7, 4))
ax.plot(NS, [per_N[N]["+N ridge"]["MAPE"] for N in NS], "o-", label="ridge, meta + N cycles")
ax.plot(NS, [per_N[N]["+N forêt"]["MAPE"] for N in NS], "s-", label="forêt, meta + N cycles")
for k, ls in (("réplicats", "--"), ("meta ridge", ":"), ("médiane", "-.")): ax.axhline(res[k]["MAPE"], ls=ls, color="gray", label=f"{k} (sans historique)")
ax.set_xscale("log"); ax.set_xlabel("N premiers cycles"); ax.set_ylabel("MAPE %"); ax.legend(fontsize=8); ax.set_title("SNL : erreur sur la durée de vie selon l'historique disponible")
fig.tight_layout(); fig.savefig(ROOT / "reports/figures/bl_03_mape_vs_N.png", dpi=120)
