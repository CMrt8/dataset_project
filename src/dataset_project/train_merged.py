# Import packages

import joblib
import pandas as pd

from sklearn.compose import ColumnTransformer, make_column_selector
from sklearn.ensemble import (
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor)

from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# Import raw data

Raw_data = pd.read_csv("raw_data/ev_battery_health.csv")

# Select X features
X = Raw_data
All_targets  = ["state_of_health_pct", "remaining_useful_life_cycles", "failure_risk_label", "degradation_category"]
IDs = ["battery_id","observation_id"]
Dates = ["observation_date","last_service_date","manufacture_date"]
Leaky_data = ["capacity_fade_pct"]
cols_to_drop_now = All_targets + Leaky_data # We will use battery IDs lateron
X = X.drop(columns=cols_to_drop_now)

# Feature engineering
date_cols = ["manufacture_date","observation_date","last_service_date"]
for col in date_cols:
    X[col] = pd.to_datetime(X[col])
X["days_since_service"] = (X["observation_date"] - X["last_service_date"]).dt.days      # jours depuis la dernière révision
X["age_days_from_dates"] = (X["observation_date"] - X["manufacture_date"]).dt.days      # âge recalculé (comble les trous de battery_age_days)
X["never_serviced"] = (X["last_service_date"].isna()).astype(int)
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
    X[col] = (X.groupby("battery_id")[col].transform(fill_group))

X["bms_firmware_version"] = X["bms_firmware_version"].fillna("unknown_bms").astype(str)

X = X.drop(columns=IDs) # no need for battery ID anymore
X = X.drop(columns=Dates) # no need for datetimes anymore

#Select targets
y_FAIL = Raw_data["failure_risk_label"]
y_RUL = Raw_data["remaining_useful_life_cycles"]

# Encode targets
risk_mapping_binary = {
    "Low": 0,
    "Medium": 1,
    "High": 1,
}

y_FAIL_enc_bin = y_FAIL.map(risk_mapping_binary)

risk_mapping_multicat = {
    "Low": 0,
    "Medium": 1,
    "High": 2,
}

y_FAIL_enc_mult = y_FAIL.map(risk_mapping_multicat)

# Split train and test data
gss = GroupShuffleSplit(n_splits=1,test_size=0.2,random_state=42)
groups = Raw_data["battery_id"]
train_idx, test_idx = next(gss.split(X,y=None, groups=groups))
X_train = X.iloc[train_idx]
X_test = X.iloc[test_idx]
y_train_FAIL_bin = y_FAIL_enc_bin.iloc[train_idx]
y_test_FAIL_bin = y_FAIL_enc_bin.iloc[test_idx]
y_train_FAIL_mult = y_FAIL_enc_mult.iloc[train_idx]
y_test_FAIL_mult = y_FAIL_enc_mult.iloc[test_idx]
y_train_RUL = y_RUL.iloc[train_idx]
y_test_RUL = y_RUL.iloc[test_idx]

# Preprocessing Pipeline
num_col = make_column_selector(dtype_include=['int64', 'float64'])
imputer_num = SimpleImputer(strategy='median')
std_scaler = StandardScaler()
preproc_numerical = Pipeline([('imputer', imputer_num),('standard_scaler', std_scaler)])

cat_col = make_column_selector(dtype_include=['object','bool'])
cat_imputer = SimpleImputer(strategy='most_frequent')
cat_encoder =  OneHotEncoder(drop='if_binary', sparse_output=False, handle_unknown='ignore')
preproc_categorical = Pipeline([('imputer', cat_imputer),('one_hot_encoder',cat_encoder)])

preproc_pipe = ColumnTransformer([
    ('num_transformer', preproc_numerical, num_col),
    ('cat_transformer', preproc_categorical, cat_col)],
    remainder='passthrough')

# Failure risk Binary classification pipeline creation
best_model_FAIL_bin = LogisticRegression(class_weight='balanced', max_iter=2000, random_state=42, C=0.001)
best_FAIL_bin_pipe = Pipeline([('preprocessor', preproc_pipe),('model', best_model_FAIL_bin)])

# Failure risk Mulitclass classification pipeline creation
best_model_FAIL_mult = HistGradientBoostingClassifier(random_state=42, min_samples_leaf = 50, max_leaf_nodes = 15, max_iter = 500, learning_rate = 0.05, l2_regularization = 0.1)
best_FAIL_mult_pipe = Pipeline([('preprocessor', preproc_pipe),('model', best_model_FAIL_mult)])

# Remaining Useful Life Regression pipeline creation
best_model_RUL = HistGradientBoostingRegressor(random_state=42, min_samples_leaf = 10, max_leaf_nodes = 63, max_depth = 5, learning_rate = 0.1, l2_regularization = 10)
best_RUL_pipe  = Pipeline([("preprocessor", preproc_pipe),("model", best_model_RUL)])


# Fit models

best_FAIL_bin_pipe.fit(X_train,y_train_FAIL_bin)
best_FAIL_mult_pipe.fit(X_train,y_train_FAIL_mult)
best_RUL_pipe.fit(X_train,y_train_RUL)


# Save models as joblib
joblib.dump(best_FAIL_bin_pipe, "models/best_FAIL_bin_pipe.joblib")
joblib.dump(best_FAIL_mult_pipe, "models/best_FAIL_mult_pipe.joblib")
joblib.dump(best_RUL_pipe, "models/best_RUL_pipe.joblib")

# Inform user that it is done
print('Model training done: saved as .joblibs')
