from pathlib import Path
import argparse

import joblib
import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "models"

preprocessor = joblib.load(MODEL_DIR / "preprocessor.joblib")
model = joblib.load(MODEL_DIR / "logistic_regression.joblib")

FEATURES = list(preprocessor.feature_names_in_)


def predict_churn(data: pd.DataFrame) -> pd.DataFrame:

    missing = [col for col in FEATURES if col not in data.columns]

    if missing:
        raise ValueError(f"Missing required features: {missing}")

    X = data[FEATURES].copy()

    # Clean categorical values
    for col in X.select_dtypes(include=["object", "string"]).columns:
        X[col] = X[col].str.strip()

    # Convert numeric features
    numeric_features = [
        "tenure",
        "MonthlyCharges",
        "TotalCharges",
        "SeniorCitizen"
    ]

    for col in numeric_features:
        X[col] = pd.to_numeric(X[col], errors="coerce")

    # Handle new customers, matching the original cleaning notebook
    X.loc[
        (X["tenure"] == 0) & X["TotalCharges"].isna(),
        "TotalCharges"
    ] = 0

    if X.isna().any().any():
        raise ValueError("Missing or invalid customer values detected.")

    if not np.isfinite(X[numeric_features].to_numpy()).all():
        raise ValueError("Invalid numeric values detected.")

    # Apply saved preprocessing
    transformed = preprocessor.transform(X)

    # Generate predictions
    probabilities = model.predict_proba(transformed)[:, 1]
    predictions = model.predict(transformed)

    results = X.copy()

    if "customerID" in data.columns:
        results.insert(0, "customerID", data["customerID"].values)

    results["ChurnProbability"] = probabilities
    results["PredictedChurn"] = predictions

    results["PredictedChurnLabel"] = np.where(
        predictions == 1, "Yes", "No"
    )

    # Same risk thresholds as your original notebook
    results["RiskLevel"] = np.select(
        [probabilities >= 0.70, probabilities >= 0.40],
        ["High Risk", "Medium Risk"],
        default="Low Risk"
    )

    return results


if __name__ == "__main__":

    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    data = pd.read_csv(args.input)

    results = predict_churn(data)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    results.to_csv(output_path, index=False)

    print("\nPrediction completed successfully!")
    print(f"Total customers: {len(results)}")

    print("\nRisk Distribution:")
    print(results["RiskLevel"].value_counts())

    print("\nSample Predictions:")
    print(results[
        ["ChurnProbability", "PredictedChurnLabel", "RiskLevel"]
    ].head())

    print(f"\nResults saved to: {output_path}")