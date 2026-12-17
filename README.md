# ChurnIQ — Cloud-Based Customer Churn Prediction & Analytics

An end-to-end machine learning and cloud analytics platform for
predicting telecom customer churn, identifying high-risk customers,
and supporting customer retention decisions.

## Key Features

- Interactive React and TypeScript dashboard
- Real-time individual customer churn prediction
- Batch CSV prediction and result export
- Customer segmentation and business analytics
- Logistic Regression and Random Forest model comparison
- AWS S3 data storage
- Event-driven AWS Lambda inference
- Amazon Athena SQL analytics
- CloudWatch execution logging
- Cloud pipeline execution history

## System Architecture

```text
React Dashboard
        |
     FastAPI
        |
    Amazon S3
        |
  S3 Event Trigger
        |
    AWS Lambda
        |
  Logistic Regression
        |
  S3 Prediction Results
        |
    Amazon Athena

CloudWatch — Execution Monitoring
```

## Model Performance

| Metric | Logistic Regression | Random Forest |
|---|---:|---:|
| Accuracy | 73.81% | 78.57% |
| Precision | 50.43% | 62.86% |
| Recall | 78.34% | 47.06% |
| F1 Score | 61.36% | 53.82% |
| ROC-AUC | 84.15% | 82.18% |

Logistic Regression was selected for deployment because of
its higher recall and ROC-AUC on the held-out test dataset.

## Dataset

- Total customers: 7,043
- Training customers: 5,634
- Testing customers: 1,409
- Original model features: 19
- Transformed features: 46
- Historical churn rate: 26.54%

## Cloud Pipeline Results

| Risk Level | Customers |
|---|---:|
| High Risk | 1,784 |
| Medium Risk | 1,661 |
| Low Risk | 3,598 |
| Total | 7,043 |

These are batch scoring results for the full demonstration dataset,
not independent model evaluation results.

## Technology Stack

### Frontend
React, TypeScript, Vite, Recharts, Lucide React

### Backend
FastAPI, Python, Pandas, NumPy

### Machine Learning
Scikit-learn, Logistic Regression, Random Forest, Joblib

### Cloud
Amazon S3, AWS Lambda, Amazon Athena, AWS IAM,
Amazon CloudWatch, Boto3

### Business Intelligence
Microsoft Power BI

## Local Installation

### Backend

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload
```

Backend: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

## AWS Authentication

Cloud features require an authorized AWS identity and the
configured project resources.

AWS credentials must never be committed to GitHub.

The public deployment must secure the cloud upload endpoint
with authentication and appropriate request limits.

## Project Status

- Local application: completed
- Cloud prediction pipeline: completed
- AWS integration: implemented
- Public production deployment: pending

## Project Contributors and Responsibilities

| Contributor | Responsibilities |
|---|---|
| Nithianandan Yathursan | AWS Cloud Infrastructure, S3, Lambda, Cloud Pipeline Automation and System Integration |
| Mufeedh Ahmed | Data Cleaning, Exploratory Data Analysis and Feature Engineering |
| Ashrif Ahamed | Machine Learning Model Development, Training and Performance Evaluation |
| Kugashanth | Frontend Development, Business Analytics and Data Visualization |

