import json
from pathlib import Path

import joblib
import pandas as pd
import numpy as np

from cloud.portable_predict import predict_row


ROOT = Path(__file__).resolve().parents[1]

preprocessor = joblib.load(
    ROOT / "models" / "preprocessor.joblib"
)

model = joblib.load(
    ROOT / "models" / "logistic_regression.joblib"
)

numeric_columns = preprocessor.transformers_[0][2]
categorical_columns = preprocessor.transformers_[1][2]

scaler = preprocessor.named_transformers_["num"]
encoder = preprocessor.named_transformers_["cat"]

assert encoder.drop is None
assert list(model.classes_) == [0, 1]

coefficients = model.coef_[0]

portable_model = {
    "intercept": float(model.intercept_[0]),
    "features": list(preprocessor.feature_names_in_),
    "numeric": {},
    "categorical": {}
}

index = 0

# Export numerical transformations
for i, name in enumerate(numeric_columns):

    portable_model["numeric"][name] = {
        "mean": float(scaler.mean_[i]),
        "scale": float(scaler.scale_[i]),
        "weight": float(coefficients[index])
    }

    index += 1

# Export categorical transformations
for name, categories in zip(
    categorical_columns,
    encoder.categories_
):

    portable_model["categorical"][name] = {}

    for category in categories:

        portable_model["categorical"][name][str(category)] = (
            float(coefficients[index])
        )

        index += 1

assert index == len(coefficients)

# Verify prediction equivalence
X_test = pd.read_csv(
    ROOT / "data" / "processed" / "X_test.csv"
)

original_probabilities = model.predict_proba(
    preprocessor.transform(X_test)
)[:, 1]

original_predictions = model.predict(
    preprocessor.transform(X_test)
)

portable_results = [
    predict_row(row, portable_model)
    for row in X_test.to_dict(orient="records")
]

portable_probabilities = np.array([
    row["ChurnProbability"]
    for row in portable_results
])

portable_predictions = np.array([
    row["PredictedChurn"]
    for row in portable_results
])

difference = np.max(
    np.abs(
        original_probabilities - portable_probabilities
    )
)

agreement = np.mean(
    original_predictions == portable_predictions
)

print("Model equivalence verification")
print("Test customers:", len(X_test))
print("Maximum probability difference:", difference)
print("Prediction agreement:", agreement * 100, "%")

if difference > 1e-10 or agreement != 1.0:
    raise ValueError("Portable model verification failed.")

output_path = ROOT / "models" / "portable_model.json"

with open(output_path, "w", encoding="utf-8") as file:

    json.dump(portable_model, file, indent=2)

print("\nModel exported successfully!")
print("Saved to:", output_path)