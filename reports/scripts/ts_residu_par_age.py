import sys, warnings, joblib, numpy as np, pandas as pd
warnings.filterwarnings("ignore")
csv, models_dir = sys.argv[1], sys.argv[2]
models = joblib.load(f"{models_dir}/replacement_models_v3.joblib")
df = pd.read_csv(csv).dropna(subset=["chemistry","battery_age_days","avg_daily_distance_km","state_of_health_pct"])
df["total_km"] = df.avg_daily_distance_km * df.battery_age_days
df["P"] = [float(models[c].coef_ @ [k, a] + models[c].intercept_) for c, k, a in zip(df.chemistry, df.total_km, df.battery_age_days)]
df["resid"] = df.state_of_health_pct - df.P
df["ab"] = pd.cut(df.battery_age_days, [0, 365, 730, 1095, 1460, 1825, 2190, 9999], labels=["<1a","1-2","2-3","3-4","4-5","5-6","6+"])
print("Résidu SOH - P par tranche d'âge (moyenne = biais du modèle chimie, sd = dispersion) :")
print(df.groupby("ab", observed=True).resid.agg(["mean","std","count"]).round(2).to_string())
# écart entre deux relevés consécutifs d'une même batterie, par âge : variance du 'bruit' vs âge
df = df.sort_values(["battery_id","battery_age_days"])
df["d_resid"] = df.groupby("battery_id").resid.diff()
df["d_age"] = df.groupby("battery_id").battery_age_days.diff()
s = df[(df.d_age > 30)]
print("\nÉcart de résidu entre deux relevés consécutifs (>30 j), par âge du second :")
print(s.groupby("ab", observed=True).d_resid.agg(["mean","std","count"]).round(2).to_string())
print("\nsd de l'écart par intervalle entre relevés (mois) :")
s = s.assign(ib=pd.cut(s.d_age/30.4375, [1,3,6,12,24,48,999]))
print(s.groupby("ib", observed=True).d_resid.agg(["mean","std","count"]).round(2).to_string())
