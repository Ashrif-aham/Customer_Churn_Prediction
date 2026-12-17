import json
from datetime import datetime, timezone
from io import BytesIO
from uuid import uuid4

import boto3
import pandas as pd

from src.predict import predict_churn


BUCKET = "churniq-customer-analytics-20261217"
REGION = "us-east-1"

INPUT_KEY = "raw/customer_churn.csv"

s3 = boto3.client("s3", region_name=REGION)


def run_pipeline():

    timestamp = datetime.now(timezone.utc)

    run_id = (
        timestamp.strftime("%Y%m%d-%H%M%S")
        + "-"
        + uuid4().hex[:8]
    )

    print("Starting ChurnIQ pipeline...")

    # Stage 1: Retrieve dataset from Amazon S3
    print("\n[1/4] Retrieving customer dataset from S3")

    response = s3.get_object(
        Bucket=BUCKET,
        Key=INPUT_KEY
    )

    with response["Body"] as body:
        content = body.read()

    data = pd.read_csv(BytesIO(content))

    if data.empty:
        raise ValueError("Customer dataset is empty.")

    print(f"Customers loaded: {len(data)}")

    # Stage 2: Generate ML predictions
    print("\n[2/4] Validating data and generating predictions")

    results = predict_churn(data)

    risk_distribution = (
        results["RiskLevel"]
        .value_counts()
        .to_dict()
    )

    print(risk_distribution)

    # Stage 3: Export prediction results to S3
    print("\n[3/4] Uploading prediction results")

    output_key = (
        f"predictions/runs/{run_id}/customer_predictions.csv"
    )

    s3.put_object(
        Bucket=BUCKET,
        Key=output_key,
        Body=results.to_csv(index=False).encode("utf-8"),
        ContentType="text/csv"
    )

    # Stage 4: Store pipeline execution metadata
    print("\n[4/4] Saving pipeline execution summary")

    summary = {
        "run_id": run_id,
        "status": "SUCCESS",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "model": "Logistic Regression",
        "total_customers": len(results),
        "risk_distribution": risk_distribution,
        "input_file": INPUT_KEY,
        "output_file": output_key
    }

    s3.put_object(
        Bucket=BUCKET,
        Key=f"pipeline-runs/{run_id}.json",
        Body=json.dumps(summary, indent=2).encode("utf-8"),
        ContentType="application/json"
    )

    print("\nPipeline completed successfully!")

    print(json.dumps(summary, indent=2))

    return summary


if __name__ == "__main__":
    run_pipeline()