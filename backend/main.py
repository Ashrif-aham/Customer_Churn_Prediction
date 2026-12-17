from pathlib import Path
from io import BytesIO
import json
import boto3
import logging
from uuid import uuid4
from botocore.exceptions import BotoCoreError, ClientError
import pandas as pd

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from src.predict import predict_churn


ROOT = Path(__file__).resolve().parents[1]
METRICS_DIR = ROOT / "outputs" / "metrics"

app = FastAPI(
    title="Customer Churn Prediction API",
    description="Customer churn prediction and retention analytics",
    version="1.0.0"
)

# Allow the future React frontend to access the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {
        "message": "Customer Churn Prediction API",
        "status": "running"
    }


@app.get("/api/health")
def health():
    return {"status": "healthy"}


# Single customer prediction
@app.post("/api/predict")
def predict(customer: dict):

    try:
        data = pd.DataFrame([customer])
        result = predict_churn(data)

        return json.loads(
            result.to_json(orient="records")
        )[0]

    except (ValueError, TypeError) as e:
        raise HTTPException(status_code=400, detail=str(e))


# Batch CSV prediction
@app.post("/api/predict/batch")
async def batch_predict(file: UploadFile = File(...)):

    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    try:
        content = await file.read(5 * 1024 * 1024 + 1)

        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Maximum CSV size is 5 MB."
            )

        data = pd.read_csv(BytesIO(content))

        if data.empty:
            raise ValueError("The CSV contains no customer records.")

        results = predict_churn(data)

        return {
            "total_customers": len(results),
            "risk_distribution": (
                results["RiskLevel"].value_counts().to_dict()
            ),
            "predictions": json.loads(
                results.to_json(orient="records")
            )
        }

    except (ValueError, TypeError) as e:
        raise HTTPException(status_code=400, detail=str(e))


# Dashboard overview from held-out test results
@app.get("/api/dashboard")
def dashboard():

    df = pd.read_csv(
        METRICS_DIR / "customer_churn_predictions.csv"
    )

    return {
        "total_customers": len(df),
        "actual_churn_rate": round(
            float(df["ActualChurn"].mean()) * 100, 2
        ),
        "predicted_churn": int(df["PredictedChurn"].sum()),
        "high_risk": int((df["RiskLevel"] == "High Risk").sum()),
        "medium_risk": int((df["RiskLevel"] == "Medium Risk").sum()),
        "low_risk": int((df["RiskLevel"] == "Low Risk").sum()),
        "risk_distribution": df["RiskLevel"].value_counts().to_dict()
    }


# Model performance
@app.get("/api/models/performance")
def model_performance():

    df = pd.read_csv(
        METRICS_DIR / "model_comparison.csv"
    )

    return df.to_dict(orient="records")


@app.get("/api/analytics")
def business_analytics():

    df = pd.read_csv(
        ROOT / "data" / "processed" / "customer_churn_cleaned.csv"
    )

    df["ChurnFlag"] = (df["Churn"] == "Yes").astype(int)

    df["TenureGroup"] = pd.cut(
        df["tenure"],
        bins=[-1, 12, 24, 48, float("inf")],
        labels=["0-12 months", "13-24 months",
                "25-48 months", "49+ months"]
    )

    def segment_analysis(column):

        grouped = df.groupby(column, observed=True).agg(
            Customers=("ChurnFlag", "size"),
            Churned=("ChurnFlag", "sum"),
            ChurnRate=("ChurnFlag", "mean")
        ).reset_index()

        grouped["ChurnRate"] = (
            grouped["ChurnRate"] * 100
        ).round(2)

        grouped = grouped.rename(
            columns={column: "Segment"}
        )

        return grouped.to_dict(orient="records")

    predictions = pd.read_csv(
        METRICS_DIR / "customer_churn_predictions.csv"
    )

    high_risk = predictions[
        predictions["RiskLevel"] == "High Risk"
    ]

    return {
        "total_customers": len(df),
        "churned_customers": int(df["ChurnFlag"].sum()),
        "churn_rate": round(float(df["ChurnFlag"].mean()) * 100, 2),
        "high_risk_monthly_charges": round(
            float(high_risk["MonthlyCharges"].sum()), 2
        ),
        "contract": segment_analysis("Contract"),
        "internet": segment_analysis("InternetService"),
        "payment": segment_analysis("PaymentMethod"),
        "tenure": segment_analysis("TenureGroup"),
        "support": segment_analysis("TechSupport")
    }

CLOUD_BUCKET = "churniq-customer-analytics-20261217"
CLOUD_REGION = "us-east-1"


def get_s3_client():
    return boto3.client("s3", region_name=CLOUD_REGION)


@app.get("/api/cloud/runs")
def cloud_runs():

    try:
        s3 = get_s3_client()

        paginator = s3.get_paginator("list_objects_v2")

        files = []

        for page in paginator.paginate(
            Bucket=CLOUD_BUCKET,
            Prefix="pipeline-runs/"
        ):
            files.extend(
                item for item in page.get("Contents", [])
                if item["Key"].endswith(".json")
            )

        files.sort(
            key=lambda item: item["LastModified"],
            reverse=True
        )

        runs = []

        for item in files[:10]:

            response = s3.get_object(
                Bucket=CLOUD_BUCKET,
                Key=item["Key"]
            )

            with response["Body"] as body:
                runs.append(json.loads(body.read()))

        return {
            "total_runs": len(files),
            "latest_run": runs[0] if runs else None,
            "runs": runs
        }

    except (BotoCoreError, ClientError):
        logging.exception("Cloud pipeline data retrieval failed")

        raise HTTPException(
            status_code=503,
            detail="AWS connection unavailable."
        )


@app.post("/api/cloud/upload")
async def cloud_upload(file: UploadFile = File(...)):

    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    content = await file.read(5 * 1024 * 1024 + 1)

    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Maximum file size is 5 MB."
        )

    try:
        data = pd.read_csv(BytesIO(content))

        if data.empty:
            raise ValueError("CSV file is empty.")

        from src.predict import FEATURES

        missing = [
            feature for feature in FEATURES
            if feature not in data.columns
        ]

        if missing:
            raise ValueError(
                f"Missing required features: {missing}"
            )

        filename = (file.filename or "dataset.csv").replace("\\", "/").split("/")[-1]

        key = f"raw/dashboard-{uuid4().hex}/{filename}"
        s3 = get_s3_client()

        s3.put_object(
            Bucket=CLOUD_BUCKET,
            Key=key,
            Body=content,
            ContentType="text/csv"
        )

        return {
            "status": "UPLOADED",
            "input_file": key,
            "total_customers": len(data),
            "message": "File uploaded. AWS Lambda will process it."
        }

    except (ValueError, TypeError) as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except (BotoCoreError, ClientError):
        logging.exception("AWS upload failed")

        raise HTTPException(
            status_code=503,
            detail="AWS upload failed."
        )