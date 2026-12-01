import pandas as pd
import joblib

from pathlib import Path
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.metrics import accuracy_score, f1_score, classification_report
from xgboost import XGBClassifier


def train_degradation_model():

    root = Path(__file__).resolve().parents[2]
    df = pd.read_csv(root / "raw_data/ev_battery_health.csv")

    X = df.drop(columns=[
        "degradation_category",
        "state_of_health_pct",
        "capacity_fade_pct",
        "remaining_useful_life_cycles"])

    y = df["degradation_category"]

    groups = df["battery_id"].copy()

    X = X.drop(columns=[
        "battery_id",
        "observation_id",
        "manufacture_date",
        "observation_date",
        "last_service_date",
        "failure_risk_label"
    ], errors="ignore")

    splitter = StratifiedGroupKFold(
        n_splits=5,
        shuffle=True,
        random_state=42)

    train_idx, test_idx = next(
        splitter.split(X, y, groups=groups))

    X_train = X.iloc[train_idx]
    X_test = X.iloc[test_idx]
    y_train = y.iloc[train_idx]
    y_test = y.iloc[test_idx]

    assert len(
        set(groups.iloc[train_idx]) &
        set(groups.iloc[test_idx])
    ) == 0

    mapping = {
        "Normal": 0,
        "Accelerated": 1,
        "Critical": 2}

    y_train_encoded = y_train.map(mapping)
    y_test_encoded = y_test.map(mapping)

    num_cols = X_train.select_dtypes(
        include="number"
    ).columns.tolist()

    cat_cols = X_train.select_dtypes(
        include="object"
    ).columns.tolist()

    numeric_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler())
    ])

    categorical_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore"))])

    preprocessor = ColumnTransformer([
        ("num", numeric_pipeline, num_cols),
        ("cat", categorical_pipeline, cat_cols)])

    classifier = XGBClassifier(
        n_estimators=100,
        max_depth=4,
        learning_rate=0.1,
        objective="multi:softprob",
        eval_metric="mlogloss",
        random_state=42)

    final_model = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", classifier)])

    weights = y_train_encoded.map({
        0: 1,
        1: 2,
        2: 5})

    final_model.fit(
        X_train,
        y_train_encoded,
        classifier__sample_weight=weights)

    predictions = final_model.predict(X_test)

    print("Accuracy:", accuracy_score(
        y_test_encoded, predictions))

    print("F1-score macro:", f1_score(
        y_test_encoded, predictions, average="macro"))

    print(classification_report(
        y_test_encoded,
        predictions,
        labels=[0, 1, 2],
        target_names=["Normal", "Accelerated", "Critical"]))

    models_dir = root / "models"
    models_dir.mkdir(exist_ok=True)

    joblib.dump(
        final_model,
        models_dir / "degradation_model.joblib")

    joblib.dump(
        mapping,
        models_dir / "degradation_mapping.joblib")

    print("Degradation model saved successfully")

    return final_model


if __name__ == "__main__":
    train_degradation_model()
