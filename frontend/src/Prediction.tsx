import { useState } from "react";
import type { FormEvent } from "react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

type Customer = Record<string, string | number>;

interface PredictionResult {
  ChurnProbability: number;
  PredictedChurnLabel: string;
  RiskLevel: string;
}

const initialCustomer: Customer = {
  gender: "",
  SeniorCitizen: "",
  Partner: "",
  Dependents: "",
  tenure: "",
  PhoneService: "",
  MultipleLines: "",
  InternetService: "",
  OnlineSecurity: "",
  OnlineBackup: "",
  DeviceProtection: "",
  TechSupport: "",
  StreamingTV: "",
  StreamingMovies: "",
  Contract: "",
  PaperlessBilling: "",
  PaymentMethod: "",
  MonthlyCharges: "",
  TotalCharges: ""
};

const yesNo = ["Yes", "No"];

const internetOptions = [
  "Yes", "No", "No internet service"
];

const fields = [
  { name: "gender", label: "Gender", options: ["Male", "Female"] },
  { name: "SeniorCitizen", label: "Senior Citizen", options: ["0", "1"] },
  { name: "Partner", label: "Partner", options: yesNo },
  { name: "Dependents", label: "Dependents", options: yesNo },
  { name: "tenure", label: "Tenure (Months)" },
  { name: "PhoneService", label: "Phone Service", options: yesNo },
  { name: "MultipleLines", label: "Multiple Lines", options: ["Yes", "No", "No phone service"] },
  { name: "InternetService", label: "Internet Service", options: ["DSL", "Fiber optic", "No"] },
  { name: "OnlineSecurity", label: "Online Security", options: internetOptions },
  { name: "OnlineBackup", label: "Online Backup", options: internetOptions },
  { name: "DeviceProtection", label: "Device Protection", options: internetOptions },
  { name: "TechSupport", label: "Technical Support", options: internetOptions },
  { name: "StreamingTV", label: "Streaming TV", options: internetOptions },
  { name: "StreamingMovies", label: "Streaming Movies", options: internetOptions },
  { name: "Contract", label: "Contract", options: ["Month-to-month", "One year", "Two year"] },
  { name: "PaperlessBilling", label: "Paperless Billing", options: yesNo },
  {
    name: "PaymentMethod",
    label: "Payment Method",
    options: [
      "Electronic check",
      "Mailed check",
      "Bank transfer (automatic)",
      "Credit card (automatic)"
    ]
  },
  { name: "MonthlyCharges", label: "Monthly Charges" },
  { name: "TotalCharges", label: "Total Charges" }
];

export default function Prediction() {

  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(name: string, value: string | number) {
    setCustomer(previous => ({ ...previous, [name]: value }));
    setResult(null);
    setError("");
  }

  async function handlePredict(event: FormEvent) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(customer)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Prediction failed."
        );
      }

      setResult(data);

    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection error.");
    } finally {
      setLoading(false);
    }
  }

  const probability = result
    ? (result.ChurnProbability * 100).toFixed(2)
    : "0";

  return (
    <div className="prediction-layout">

      <section className="panel">

        <h3>Customer Information</h3>

        <form onSubmit={handlePredict}>

          <div className="form-grid">

            {fields.map(field => (
              <div className="form-field" key={field.name}>

                <label htmlFor={field.name}>
                  {field.label}
                </label>

                {field.options ? (
                  <select
                    id={field.name}
                    required
                    disabled={loading}
                    value={customer[field.name]}
                    onChange={event =>
                      updateField(
                        field.name,
                        field.name === "SeniorCitizen" && event.target.value !== ""
                          ? Number(event.target.value)
                          : event.target.value
                      )
                    }
                  >
                    <option value="" disabled>Select {field.label.toLowerCase()}</option>
                    {field.options.map(option => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={field.name}
                    type="number"
                    min="0"
                    step={field.name === "tenure" ? "1" : "0.01"}
                    required
                    disabled={loading}
                    placeholder={"Enter " + field.label.toLowerCase()}
                    value={customer[field.name]}
                    onChange={event =>
                      updateField(field.name, event.target.value === "" ? "" : Number(event.target.value))
                    }
                  />
                )}

              </div>
            ))}

          </div>

          <button
            type="submit"
            className="predict-button"
            disabled={loading}
          >
            {loading ? "Analyzing Customer..." : "Predict Customer Churn"}
          </button>

          <button
            type="button"
            className="reset-button"
            disabled={loading}
            onClick={() => {
              setCustomer({ ...initialCustomer });
              setResult(null);
              setError("");
            }}
          >
            Reset
          </button>

        </form>

        {error && <p className="error">{error}</p>}

      </section>

      <section className="panel prediction-result">

        <h3>Prediction Result</h3>

        {result ? (
          <>
            <div className="probability">
              {probability}%
            </div>

            <p>Predicted Churn Probability</p>

            <div className="progress-track">
              <div
                style={{
                  width: `${probability}%`,
                  background:
                    result.RiskLevel === "High Risk"
                      ? "#ef4444"
                      : result.RiskLevel === "Medium Risk"
                      ? "#f59e0b"
                      : "#10b981"
                }}
              />
            </div>

            <div className="result-detail">
              <span>Prediction</span>
              <strong>{result.PredictedChurnLabel}</strong>
            </div>

            <div className="result-detail">
              <span>Risk Classification</span>
              <strong>{result.RiskLevel}</strong>
            </div>

            <div className="recommendation">
              {
                result.RiskLevel === "High Risk"
                  ? "Recommended action: Prioritize customer retention outreach."
                  : result.RiskLevel === "Medium Risk"
                  ? "Recommended action: Monitor customer satisfaction."
                  : "Recommended action: Maintain regular customer engagement."
              }
            </div>
          </>
        ) : (
          <p className="placeholder">
            Submit customer information to generate a prediction.
          </p>
        )}

      </section>

    </div>
  );
}