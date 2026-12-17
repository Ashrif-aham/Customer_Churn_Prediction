import boto3
import csv
import io
import json
import hashlib
from collections import Counter
from datetime import datetime, timezone
from urllib.parse import unquote_plus
from uuid import uuid4

from portable_predict import predict_row


BUCKET = "churniq-customer-analytics-20261217"
MODEL_KEY = "models/portable_model.json"

s3 = boto3.client("s3")

def process_dataset(input_key, event_id=None):    

    if not input_key.startswith("raw/") or not input_key.lower().endswith(".csv"):
        raise ValueError("Invalid input file.")

    if event_id:
        run_id = "s3-" + hashlib.sha256(
            f"{input_key}:{event_id}".encode("utf-8")
        ).hexdigest()[:24]
    else:
        run_id = (
            datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
            + "-" + uuid4().hex[:8]
        )

    # Load the trained portable model
    response = s3.get_object(
        Bucket=BUCKET,
        Key=MODEL_KEY
    )

    with response["Body"] as body:
        model = json.loads(body.read())

    # Retrieve customer dataset
    response = s3.get_object(
        Bucket=BUCKET,
        Key=input_key
    )

    with response["Body"] as body:
        content = body.read(5 * 1024 * 1024 + 1)

    if len(content) > 5 * 1024 * 1024:
        raise ValueError("Maximum CSV size is 5 MB.")

    reader = csv.DictReader(
        io.StringIO(content.decode("utf-8-sig"))
    )

    missing = [
        feature for feature in model["features"]
        if feature not in (reader.fieldnames or [])
    ]

    if missing:
        raise ValueError(f"Missing required features: {missing}")

    results = []
    risk_counts = Counter()

    # Generate customer predictions
    for row in reader:

        prediction = predict_row(row, model)

        result = {
            "customerID": row.get("customerID", ""),
            **{
                feature: row[feature]
                for feature in model["features"]
            },
            **prediction
        }

        results.append(result)
        risk_counts[prediction["RiskLevel"]] += 1

    if not results:
        raise ValueError("Customer dataset is empty.")

    # Convert results into CSV
    output = io.StringIO()

    writer = csv.DictWriter(
        output,
        fieldnames=list(results[0].keys())
    )

    writer.writeheader()
    writer.writerows(results)

    output_key = (
        f"predictions/runs/{run_id}/customer_predictions.csv"
    )

    # Upload prediction results
    s3.put_object(
        Bucket=BUCKET,
        Key=output_key,
        Body=output.getvalue().encode("utf-8"),
        ContentType="text/csv"
    )

    summary = {
        "run_id": run_id,
        "status": "SUCCESS",
        "execution_environment": "AWS Lambda",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "model": "Logistic Regression",
        "total_customers": len(results),
        "risk_distribution": dict(risk_counts),
        "input_file": input_key,
        "output_file": output_key
    }

    # Save execution summary
    s3.put_object(
        Bucket=BUCKET,
        Key=f"pipeline-runs/{run_id}.json",
        Body=json.dumps(summary, indent=2).encode("utf-8"),
        ContentType="application/json"
    )

    # CloudWatch execution logs
    print(json.dumps(summary))

    return summary


def lambda_handler(event, context):

    # Automatic S3 event
    if "Records" in event:

        summaries = []

        for record in event["Records"]:

            bucket = record["s3"]["bucket"]["name"]

            if bucket != BUCKET:
                raise ValueError("Unexpected S3 bucket.")

            key = unquote_plus(
                record["s3"]["object"]["key"]
            )

           
            event_id = record["s3"]["object"]["sequencer"]

            summaries.append(
                process_dataset(key, event_id)
            )
        return summaries

    # Manual Lambda test
    input_key = event.get(
        "key",
        "raw/customer_churn.csv"
    )

    return process_dataset(input_key)