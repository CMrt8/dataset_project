import pandas as pd
import joblib

from pathlib import Path

from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer

from sklearn.impute import SimpleImputer

from sklearn.preprocessing import StandardScaler
from sklearn.preprocessing import OneHotEncoder

from sklearn.ensemble import HistGradientBoostingRegressor

from sklearn.model_selection import GroupKFold
from sklearn.model_selection import RandomizedSearchCV

def train_rul_model():

    # -----------------------
    # LOAD DATA
    # -----------------------

    ROOT_DIR = (Path(__file__).resolve().parents[2])

    DATA_PATH = (ROOT_DIR/ "raw_data"/ "ev_battery_health.csv")

    df = pd.read_csv(DATA_PATH)

    # -----------------------
    # DATES
    # -----------------------

    df["manufacture_date"] = pd.to_datetime(df["manufacture_date"])

    df["observation_date"] = pd.to_datetime(df["observation_date"])

    df["last_service_date"] = pd.to_datetime(df["last_service_date"])

    # -----------------------
    # FEATURE ENGINEERING
    # -----------------------

    df["days_since_service"] = (df["observation_date"] - df["last_service_date"]).dt.days

    df["never_serviced"] = (df["last_service_date"].isna().astype(int))

    # ------------------------------------------
    # REPAIR CONSTANT COLUMNS (replace NaN)
    # ------------------------------------------

    constant_cols = [
        "chemistry",
        "manufacturer",
        "vehicle_model",
        "pack_capacity_kwh",
        "climate_zone"
    ]

    for col in constant_cols:

        def fill_group(group):

            mode_values = group.mode()

            if len(mode_values) > 0:
                most_frequent = mode_values.iloc[0]
                return group.fillna(most_frequent)

            return group

        df[col] = (df.groupby("battery_id")[col].transform(fill_group))

    # -----------------------
    # GROUPS (per battery_id)
    # -----------------------

    groups = df["battery_id"]

    # -----------------------
    # REMOVE UNUSED COLUMNS
    # -----------------------

    drop_cols = [
        "observation_id",
        "battery_id",
        "state_of_health_pct",
        "failure_risk_label",
        "degradation_category",
        "capacity_fade_pct",
        "manufacture_date",
        "observation_date",
        "last_service_date"
    ]

    # -----------------------
    # TARGET
    # -----------------------

    target = "remaining_useful_life_cycles"

    y = df[target]

    X = df.drop(columns=[target] + drop_cols)

    # -----------------------
    # FEATURES (num and cat)
    # -----------------------

    num_features = (X.select_dtypes(exclude=["object", "string"]).columns)

    cat_features = (X.select_dtypes(include=["object", "string"]).columns)

    # -----------------------
    # PREPROCESSING
    # -----------------------

    num_transformer = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler())
    ])

    cat_transformer = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore"))
    ])

    preprocessor = ColumnTransformer([
        ("num", num_transformer, num_features),
        ("cat", cat_transformer, cat_features)
    ])

    # -----------------------
    # MODEL
    # -----------------------

    model = Pipeline([
        ("preprocessor", preprocessor),
        ("model", HistGradientBoostingRegressor(
                learning_rate=0.05,
                max_depth=5,
                max_leaf_nodes=31,
                min_samples_leaf=20,
                l2_regularization=0.01,
                random_state=42)
        )
    ])

    # -----------------------
    # TRAIN ON ALL DATA
    # -----------------------

    model.fit(X, y)

    # -----------------------
    # SAVE MODEL
    # -----------------------

    MODEL_PATH = (ROOT_DIR/ "models"/ "hgb_rul_model.joblib")

    joblib.dump(model, MODEL_PATH)

    print("Model saved to models/hgb_rul_model.joblib")

    return model


def main():

    train_rul_model()

if __name__ == "__main__":
    main()
