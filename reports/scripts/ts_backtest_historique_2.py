"""Variantes ancrées sur le dernier relevé (le meilleur ancrage d'après le 1er backtest) :
  V1  dernier relevé + pente chimie                         (prod)
  V4  dernier relevé + r × pente chimie, r = ratio propre rétréci vers 1 (lambda)
  V5  dernier relevé + pente propre dans le temps (S ~ âge), rétrécie vers la pente chimie
  V6  dernier relevé lissé (moyenne des k derniers résidus) + pente chimie
"""
import sys, warnings, joblib, numpy as np, pandas as pd
warnings.filterwarnings("ignore")
csv, models_dir = sys.argv[1], sys.argv[2]
DPM = 30.4375; THR = 80.0
models = joblib.load(f"{models_dir}/replacement_models_v3.joblib")
df = pd.read_csv(csv).dropna(subset=["chemistry","battery_age_days","avg_daily_distance_km","state_of_health_pct"])
df["total_km"] = df.avg_daily_distance_km * df.battery_age_days
df = df.sort_values(["battery_id","battery_age_days"])
df = df[~df.duplicated(["battery_id","battery_age_days"])]
df["P"] = [float(models[c].coef_ @ [k, a] + models[c].intercept_) for c, k, a in zip(df.chemistry, df.total_km, df.battery_age_days)]

def own_ratio(Sh, Ph, lam):
    dP = Ph - Ph.mean(); dS = Sh - Sh.mean(); sPP = float(dP @ dP)
    r_hat = float(dP @ dS / sPP) if sPP > 0 else 1.0
    return (sPP * r_hat + lam) / (sPP + lam)

rows = []
for bid, g in df.groupby("battery_id", sort=False):
    S = g.state_of_health_pct.to_numpy(); P = g.P.to_numpy(); age = g.battery_age_days.to_numpy()
    for n in (1, 3, 5, 8, 12):
        if len(g) < n + 1: continue
        Sh, Ph, ah = S[:n], P[:n], age[:n]; last = n - 1
        r50, r150 = own_ratio(Sh, Ph, 50), own_ratio(Sh, Ph, 150)
        resid = Sh - Ph
        smooth3 = Ph[last] + resid[-3:].mean()
        for j in range(n, len(g)):
            h = (age[j] - ah[last]) / DPM
            if h < 1: continue
            dP = P[j] - Ph[last]
            rows.append(dict(n=n, h=h, truth=S[j], V1=Sh[last] + dP, V4_50=Sh[last] + r50 * dP, V4_150=Sh[last] + r150 * dP, V6=smooth3 + dP))
R = pd.DataFrame(rows)
R["hb"] = pd.cut(R.h, [0, 6, 12, 24, 48, 999], labels=["1-6", "6-12", "12-24", "24-48", "48+"])
cols = ["V1", "V4_50", "V4_150", "V6"]
def mae(g): return pd.Series({c: (g[c] - g.truth).abs().mean() for c in cols} | {"N": len(g)})
print("=== MAE SOH projeté, ancrage dernier relevé ===")
print(R.groupby(["n", "hb"], observed=True).apply(mae, include_groups=False).round(2).to_string())

print("\n=== Mois avant 80 % ===")
rows = []
for bid, g in df.groupby("battery_id", sort=False):
    S = g.state_of_health_pct.to_numpy(); P = g.P.to_numpy(); age = g.battery_age_days.to_numpy(); km = g.total_km.to_numpy()
    below = np.where(S <= THR)[0]
    if len(below) == 0: continue
    jc = below[0]; m = models[g.chemistry.iloc[0]]
    for n in (1, 3, 5, 8):
        if jc < n: continue
        Sh, Ph, ah, kh = S[:n], P[:n], age[:n], km[:n]; last = n - 1
        if Sh[last] <= THR: continue
        kpm = (kh[last] / max(ah[last], 1)) * DPM
        truth = (age[jc] - ah[last]) / DPM
        r50, r150 = own_ratio(Sh, Ph, 50), own_ratio(Sh, Ph, 150)
        anchor6 = Ph[last] + (Sh - Ph)[-3:].mean()
        def months_to(anchor, ratio):
            for mm in range(1, 121):
                Pm = float(m.coef_ @ [kh[last] + mm * kpm, ah[last] + mm * DPM] + m.intercept_)
                if anchor + ratio * (Pm - Ph[last]) <= THR: return mm
            return 121
        rows.append(dict(n=n, truth=truth, V1=months_to(Sh[last], 1.0), V4_50=months_to(Sh[last], r50), V4_150=months_to(Sh[last], r150), V6=months_to(anchor6, 1.0)))
D = pd.DataFrame(rows)
def mm(g): return pd.Series({c: (g[c] - g.truth).abs().mean() for c in cols} | {f"biais {c}": (g[c]-g.truth).mean() for c in cols} | {"N": len(g)})
print(D.groupby("n").apply(mm, include_groups=False).round(1).to_string())
