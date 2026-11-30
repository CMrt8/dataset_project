# train.py

import joblib
import pandas as pd

from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split

def train_model():

    df = pd.read_csv(
        "raw_data/ev_battery_health.csv"
    )

    features = [
        "battery_age_days",
        "cycle_count",
        "avg_daily_distance_km",
        "fast_charge_ratio",
        "avg_ambient_temp_c"
    ]

    X = df[features]
    y = df["remaining_useful_life_cycles"]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42
    )

    model = Pipeline([
        ("imputer",SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("linear_regression",LinearRegression())
    ])

    model.fit(X_train, y_train)

    joblib.dump(
        model,
        "models/rul_baseline.joblib"
    )

if __name__ == "__main__":
    train_model()
