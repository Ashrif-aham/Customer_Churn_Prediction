import { useState } from "react";
import type { FormEvent, CSSProperties } from "react";
import { User, ClipboardList, Wifi, ShieldCheck, Wallet, Sparkles, RotateCcw, Activity } from "lucide-react";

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

const internetFields = [
  "OnlineSecurity", "OnlineBackup", "DeviceProtection", "TechSupport",
  "StreamingTV", "StreamingMovies"
];

const fieldGroups = [
  { title: "Customer Profile", icon: User, names: ["gender", "SeniorCitizen", "Partner", "Dependents"] },
  { title: "Account Information", icon: ClipboardList, names: ["tenure", "Contract", "PaperlessBilling", "PaymentMethod"] },
  { title: "Phone & Internet", icon: Wifi, names: ["PhoneService", "MultipleLines", "InternetService"] },
  { title: "Additional Services", icon: ShieldCheck, names: internetFields },
  { title: "Billing", icon: Wallet, names: ["MonthlyCharges", "TotalCharges"] }
];

const sampleCustomer: Customer = {
  gender: "Female",
  SeniorCitizen: 1,
  Partner: "No",
  Dependents: "No",
  tenure: 8,
  PhoneService: "Yes",
  MultipleLines: "Yes",
  InternetService: "Fiber optic",
  OnlineSecurity: "No",
  OnlineBackup: "No",
  DeviceProtection: "No",
  TechSupport: "No",
  StreamingTV: "Yes",
  StreamingMovies: "Yes",
  Contract: "Month-to-month",
  PaperlessBilling: "Yes",
  PaymentMethod: "Electronic check",
  MonthlyCharges: 100.15,
  TotalCharges: 801.20
};

export default function Prediction() {

  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(name: string, value: string | number) {
    setCustomer(previous => {
      const next = { ...previous, [name]: value };
      if (name === "PhoneService") {
        if (value === "No") next.MultipleLines = "No phone service";
        else if (previous.MultipleLines === "No phone service") next.MultipleLines = "";
      }
      if (name === "InternetService") {
        for (const feature of internetFields) {
          if (value === "No") next[feature] = "No internet service";
          else if (previous[feature] === "No internet service") next[feature] = "";
        }
      }
      return next;
    });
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

  const completed = fields.filter(field => customer[field.name] !== "").length;
  const riskColor = result?.RiskLevel === "High Risk" ? "#ef4444"
    : result?.RiskLevel === "Medium Risk" ? "#d97706" : "#059669";

  const probability = result
    ? (result.ChurnProbability * 100).toFixed(2)
    : "0";

  return (
    <div className="prediction-layout">

      <section className="panel">

        <div className="prediction-form-header">
          <h3>Customer Information</h3>
          <button type="button" className="sample-customer-button" disabled={loading}
            onClick={() => {
              setCustomer({ ...sampleCustomer });
              setResult(null);
              setError("");
            }}>
            <Sparkles size={16} /> Load Sample Customer
          </button>
        </div>
        <div className="prediction-completion">
          <div><span>Form completion</span><strong>{completed} of {fields.length} fields</strong></div>
          <progress value={completed} max={fields.length} aria-label="Customer form completion" />
        </div>

        <form className="prediction-form" onSubmit={handlePredict}>
          {fieldGroups.map(group => (
            <fieldset className="prediction-fieldset" key={group.title}>
              <legend><span><group.icon size={17} aria-hidden="true" />{group.title}</span></legend>
              <div className="form-grid">
                {group.names.map(name => {
                  const field = fields.find(item => item.name === name);
                  if (!field) return null;
                  const phoneDependent = name === "MultipleLines";
                  const internetDependent = internetFields.includes(name);
                  const dependentDisabled =
                    (phoneDependent && customer.PhoneService !== "Yes") ||
                    (internetDependent && customer.InternetService !== "DSL" && customer.InternetService !== "Fiber optic");
                  const options = field.options?.filter(option =>
                    !(phoneDependent && customer.PhoneService === "Yes" && option === "No phone service") &&
                    !(internetDependent && customer.InternetService !== "No" && option === "No internet service")
                  );
                  return (
              <div className="form-field" key={field.name}>

                <label htmlFor={field.name}>
                  {field.label}
                </label>

                {field.options ? (
                  <select
                    id={field.name}
                    required
                    disabled={loading || dependentDisabled}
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
                    {options?.map(option => (
                      <option key={option} value={option}>
                        {field.name === "SeniorCitizen" ? (option === "1" ? "Yes" : "No") : option}
                      </option>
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
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div className="prediction-actions">
          <button
            type="submit"
            className="predict-button"
            disabled={loading}
          >
            <Activity size={17} aria-hidden="true" /> {loading ? "Analyzing Customer..." : "Predict Customer Churn"}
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
            <RotateCcw size={16} aria-hidden="true" /> Reset
          </button>
          </div>
        </form>

        {error && <p className="error" role="alert">{error}</p>}

      </section>

      <section className="panel prediction-result prediction-summary" aria-live="polite">

        <h3>Prediction Result</h3>

        {result ? (
          <>
            <div className="prediction-gauge" style={{ "--risk": riskColor, "--score": probability + "%" } as CSSProperties}>
              <div className="prediction-gauge-center">
                <strong>{probability}%</strong>
                <span>Churn probability</span>
              </div>
            </div>

            <div className="result-detail">
              <span>Prediction</span>
              <strong>{result.PredictedChurnLabel === "Yes" ? "Likely to churn" : "Likely to stay"}</strong>
            </div>

            <div className="result-detail">
              <span>Risk Classification</span>
              <strong className="prediction-risk-pill" style={{ "--risk": riskColor } as CSSProperties}>{result.RiskLevel}</strong>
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
          <div className="prediction-empty">
            <div className="prediction-empty-icon"><Activity size={32} aria-hidden="true" /></div>
            <strong>{loading ? "Analyzing customer" : "Ready for prediction"}</strong>
            <p>{loading ? "Calculating churn risk..." : "Complete the form and select Predict Customer Churn to see the risk assessment."}</p>
          </div>
        )}

      </section>

    </div>
  );
}