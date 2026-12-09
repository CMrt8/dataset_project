"""Backtest : l'historique d'une batterie améliore-t-il la projection de son SOH et sa date de remplacement ?

Trois variantes, toutes sur la pente de la chimie P(t) = modèle de remplacement (km, âge) :
  V1 dernier relevé  : SOH(T) = SOH_dernier + (P(T) - P(t_dernier))          [ce qui est en prod]
  V2 ancrage moyen   : SOH(T) = P(T) + moyenne(SOH_hist - P_hist)            [l'historique lisse le bruit]
  V3 pente propre    : SOH(T) = moy(SOH_hist) + r (P(T) - moy(P_hist)),  r = ratio propre, rétréci vers 1
Historique = les n premiers relevés ; cibles = relevés suivants, groupés par horizon.
"""
import sys, warnings, joblib, numpy as np, pandas as pd
warnings.filterwarnings("ignore")
csv, models_dir = sys.argv[1], sys.argv[2]
DPM = 30.4375; THR = 80.0
models = joblib.load(f"{models_dir}/replacement_models_v3.joblib")

df = pd.read_csv(csv).dropna(subset=["chemistry","battery_age_days","avg_daily_distance_km","state_of_health_pct"])
df["total_km"] = df.avg_daily_distance_km * df.battery_age_days
df = df.sort_values(["battery_id","battery_age_days"])
# dédoublonne les âges identiques dans une même batterie
df = df[~df.duplicated(["battery_id","battery_age_days"])]
# P : SOH prédit par la pente de la chimie, à chaque relevé
df["P"] = [float(models[c].coef_ @ [k, a] + models[c].intercept_) for c, k, a in zip(df.chemistry, df.total_km, df.battery_age_days)]

LAMBDAS = [20, 50, 150]
rows = []
for bid, g in df.groupby("battery_id", sort=False):
    S = g.state_of_health_pct.to_numpy(); P = g.P.to_numpy(); age = g.battery_age_days.to_numpy()
    chem = g.chemistry.iloc[0]
    for n in (1, 2, 3, 5, 8, 12):
        if len(g) < n + 1: continue
        Sh, Ph, ah = S[:n], P[:n], age[:n]
        last = n - 1
        off2 = float(np.mean(Sh - Ph))
        dP = Ph - Ph.mean(); dS = Sh - Sh.mean(); sPP = float(dP @ dP)
        r_hat = float(dP @ dS / sPP) if sPP > 0 else 1.0
        r = {lam: (sPP * r_hat + lam) / (sPP + lam) for lam in LAMBDAS}
        for j in range(n, len(g)):
            h = (age[j] - ah[last]) / DPM
            if h < 1: continue
            truth = S[j]
            v1 = Sh[last] + (P[j] - Ph[last])
            v2 = P[j] + off2
            v3 = {lam: Sh.mean() + r[lam] * (P[j] - Ph.mean()) for lam in LAMBDAS}
            rows.append(dict(battery=bid, chem=chem, n=n, h=h, truth=truth, V1=v1, V2=v2, **{f"V3_{lam}": v3[lam] for lam in LAMBDAS}, r_hat=r_hat, sPP=sPP))
R = pd.DataFrame(rows)
R["hb"] = pd.cut(R.h, [0, 6, 12, 24, 48, 999], labels=["1-6", "6-12", "12-24", "24-48", "48+"])
print(f"{len(R)} couples (historique, cible), {R.battery.nunique()} batteries, ratio propre r_hat (n=8) : p10 {R[R.n==8].r_hat.quantile(.1):.2f} médiane {R[R.n==8].r_hat.median():.2f} p90 {R[R.n==8].r_hat.quantile(.9):.2f}")

cols = ["V1", "V2"] + [f"V3_{lam}" for lam in LAMBDAS]
def mae(g): return pd.Series({c: (g[c] - g.truth).abs().mean() for c in cols} | {"N": len(g)})
print("\n=== MAE du SOH projeté (points), par nombre de relevés d'historique n et horizon (mois) ===")
tab = R.groupby(["n", "hb"], observed=True).apply(mae, include_groups=False).round(2)
print(tab.to_string())
print("\n=== MAE toutes horizons, par n ===")
print(R.groupby("n").apply(mae, include_groups=False).round(2).to_string())

# --- Date de remplacement : batteries vues franchir 80 % ---
print("\n=== Mois avant le passage sous 80 % (batteries vues franchir le seuil) ===")
rows = []
for bid, g in df.groupby("battery_id", sort=False):
    S = g.state_of_health_pct.to_numpy(); P = g.P.to_numpy(); age = g.battery_age_days.to_numpy(); km = g.total_km.to_numpy()
    below = np.where(S <= THR)[0]
    if len(below) == 0: continue
    jc = below[0]
    chem = g.chemistry.iloc[0]; m = models[chem]
    for n in (1, 3, 5, 8):
        if jc < n: continue                      # il faut n relevés avant le passage
        Sh, Ph, ah, kh = S[:n], P[:n], age[:n], km[:n]
        if Sh[n-1] <= THR: continue
        last = n - 1
        kpm = (kh[last] / max(ah[last], 1)) * DPM  # km/mois courant, usage constant
        truth = (age[jc] - ah[last]) / DPM
        dP = Ph - Ph.mean(); dS = Sh - Sh.mean(); sPP = float(dP @ dP)
        r_hat = float(dP @ dS / sPP) if sPP > 0 else 1.0
        r = (sPP * r_hat + 50) / (sPP + 50)
        def months_to(anchor_soh, anchor_P_at_last, ratio, base_mean_S=None, base_mean_P=None):
            for mm in range(1, 121):
                Pm = float(m.coef_ @ [kh[last] + mm * kpm, ah[last] + mm * DPM] + m.intercept_)
                s = (base_mean_S + ratio * (Pm - base_mean_P)) if base_mean_S is not None else anchor_soh + (Pm - anchor_P_at_last)
                if s <= THR: return mm
            return 121
        v1 = months_to(Sh[last], Ph[last], 1.0)
        v2 = months_to(None, None, 1.0, Sh.mean() + 0, Ph.mean()) if False else months_to(Ph[last] + float(np.mean(Sh - Ph)), Ph[last], 1.0)
        v3 = months_to(None, None, r, Sh.mean(), Ph.mean())
        rows.append(dict(n=n, truth=truth, V1=v1, V2=v2, V3=v3))
D = pd.DataFrame(rows)
def mm(g): return pd.Series({c: (g[c] - g.truth).abs().mean() for c in ["V1","V2","V3"]} | {"biais V1": (g.V1-g.truth).mean(), "biais V3": (g.V3-g.truth).mean(), "N": len(g), "vérité médiane": g.truth.median()})
print(D.groupby("n").apply(mm, include_groups=False).round(1).to_string())
