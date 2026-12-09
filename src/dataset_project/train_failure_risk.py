# train failure risk.py

# import packages
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler
from sklearn.preprocessing import OrdinalEncoder
from sklearn.preprocessing import OneHotEncoder
from sklearn.impute import SimpleImputer
from sklearn.compose import make_column_selector
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
import joblib



def train_failure_risk_model():

    #  import raw data
    Raw_data = pd.read_csv("../raw_data/ev_battery_health.csv")

    # select features and target
    y = Raw_data["failure_risk_label"]
    X = Raw_data
    X = X.drop(columns=["failure_risk_label","battery_id","observation_id", "manufacture_date", "observation_date", "state_of_health_pct", "remaining_useful_life_cycles", "degradation_category"])

    # encode target y
    encoder = OrdinalEncoder(categories=[["Low", "Medium", "High"]])
    y_encoded = encoder.fit_transform(pd.DataFrame(y))
    y_encoded = pd.DataFrame(y_encoded)

    # Train test split data (grouped by battery ID)
    gss = GroupShuffleSplit(n_splits=1,test_size=0.2,random_state=42)
    train_idx, test_idx = next(gss.split(X,y_encoded, Raw_data["battery_id"]))
    X_train = X.iloc[train_idx]
    X_test = X.iloc[test_idx]
    y_train = y_encoded.iloc[train_idx]
    y_test = y_encoded.iloc[test_idx]

    # Numerical Preprocessing pipeline
    num_col = make_column_selector(dtype_include=['int64', 'float64'])
    imputer_num = SimpleImputer(strategy='median')
    std_scaler = StandardScaler()
    preproc_numerical = Pipeline([('imputer', imputer_num),('standard_scaler', std_scaler)])

    # Categorical Preprocessing pipeline
    cat_col = make_column_selector(dtype_include=['object','bool'])
    cat_imputer = SimpleImputer(strategy='most_frequent')
    cat_encoder =  OneHotEncoder(drop='if_binary', sparse_output=False, handle_unknown='ignore')
    preproc_categorical = Pipeline([('imputer', cat_imputer),('one_hot_encoder',cat_encoder)])

    # Full Preprocessing pipeline

    preproc_pipe = ColumnTransformer([
    ('num_transformer', preproc_numerical, num_col),
    ('cat_transformer', preproc_categorical, cat_col)],
    remainder='passthrough')

    # Baseline model pipeline
    model = LogisticRegression()
    failure_risk_model = Pipeline([('preprocessor', preproc_pipe),('model', model)])

    # Fit pipe
    failure_risk_model.fit(X_train,y_train)

    # save model as joblib

    joblib.dump(
        failure_risk_model,
        "models/failure_risk_model.joblib"
    )

if __name__ == "__main__":
    train_failure_risk_model()
