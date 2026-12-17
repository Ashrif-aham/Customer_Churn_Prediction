import math


def predict_row(row, model):

    score = model["intercept"]

    # Numerical feature transformation
    for name, config in model["numeric"].items():

        raw_value = str(row.get(name, "")).strip()

        if (
            name == "TotalCharges"
            and not raw_value
            and float(row["tenure"]) == 0
        ):
            value = 0.0
        else:
            value = float(raw_value)

        if not math.isfinite(value):
            raise ValueError(f"Invalid numeric feature: {name}")

        standardized = (
            value - config["mean"]
        ) / config["scale"]

        score += standardized * config["weight"]

    # Categorical feature transformation
    for name, weights in model["categorical"].items():

        value = str(row.get(name, "")).strip()

        if not value:
            raise ValueError(f"Missing categorical feature: {name}")

        if name == "SeniorCitizen":
            value = str(int(float(value)))

        score += weights.get(value, 0.0)

    # Logistic Regression probability
    if score >= 0:
        probability = 1 / (1 + math.exp(-score))
    else:
        exponent = math.exp(score)
        probability = exponent / (1 + exponent)

    prediction = int(score > 0)

    # Risk classification
    if probability >= 0.70:
        risk = "High Risk"
    elif probability >= 0.40:
        risk = "Medium Risk"
    else:
        risk = "Low Risk"

    return {
        "ChurnProbability": probability,
        "PredictedChurn": prediction,
        "PredictedChurnLabel": "Yes" if prediction else "No",
        "RiskLevel": risk
    }