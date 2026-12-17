import { useState } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  Search
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

interface CustomerPrediction {
  customerID?: string;
  ChurnProbability: number;
  PredictedChurnLabel: string;
  RiskLevel: string;
  [key: string]: string | number | undefined;
}

interface BatchResult {
  total_customers: number;
  risk_distribution: Record<string, number>;
  predictions: CustomerPrediction[];
}

export default function BatchPrediction() {

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [riskFilter, setRiskFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const pageSize = 15;

  function selectFile(selected?: File) {

    if (!selected) return;

    setError("");
    setResult(null);
    setFile(null);

    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setError("Please select a CSV file.");
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      setError("Maximum file size is 5 MB.");
      return;
    }

    setFile(selected);
  }

  async function runPrediction() {

    if (!file) return;

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(
        `${API_URL}/api/predict/batch`,
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Batch prediction failed."
        );
      }

      setResult(data);
      setRiskFilter("All");
      setSearch("");
      setPage(0);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Connection error."
      );
    } finally {
      setLoading(false);
    }
  }

  const filtered = (result?.predictions || []).filter(customer => {

    const matchesRisk =
      riskFilter === "All" || customer.RiskLevel === riskFilter;

    const matchesSearch =
      Object.values(customer).some(value =>
        String(value).toLowerCase().includes(search.toLowerCase())
      );

    return matchesRisk && matchesSearch;

  });

  const visibleCustomers = filtered.slice(
    page * pageSize,
    (page + 1) * pageSize
  );

  function downloadCSV() {

    if (!result?.predictions.length) return;

    const rows = result.predictions;
    const headers = Object.keys(rows[0]);

    function escapeCSV(value: unknown) {

      let text = String(value ?? "");

      if (
        typeof value === "string" &&
        /^[=+\-@\t\r]/.test(text)
      ) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    }

    const csv = [
      headers.map(escapeCSV).join(","),
      ...rows.map(row =>
        headers.map(header => escapeCSV(row[header])).join(",")
      )
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "customer_churn_predictions.csv";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="batch-page">

      <section className="panel">

        <h3>Upload Customer Dataset</h3>

        <label
          className="upload-zone"
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            selectFile(event.dataTransfer.files[0]);
          }}
        >

          <Upload size={36} color="#2563eb" />

          <strong>Choose CSV file</strong>

          <span>Click to browse or drag and drop</span>

          <small>CSV files only · Maximum 5 MB</small>

          <input
            type="file"
            accept=".csv"
            className="upload-input"
            onChange={event =>
              selectFile(event.target.files?.[0])
            }
          />

        </label>

        {file && (
          <div className="selected-file">
            <FileSpreadsheet size={22} />
            <div>
              <strong>{file.name}</strong>
              <small>
                {(file.size / 1024).toFixed(2)} KB
              </small>
            </div>
          </div>
        )}

        <button
          className="predict-button"
          onClick={runPrediction}
          disabled={!file || loading}
        >
          {loading
            ? "Processing Dataset..."
            : "Run Batch Prediction"}
        </button>

        {error && <p className="error">{error}</p>}

      </section>

      {result && (
        <>

          <div className="kpi-grid">

            <div className="kpi">
              <span>Total Customers</span>
              <h2>{result.total_customers}</h2>
            </div>

            <div className="kpi">
              <span>High Risk</span>
              <h2 style={{ color: "#ef4444" }}>
                {result.risk_distribution["High Risk"] || 0}
              </h2>
            </div>

            <div className="kpi">
              <span>Medium Risk</span>
              <h2 style={{ color: "#f59e0b" }}>
                {result.risk_distribution["Medium Risk"] || 0}
              </h2>
            </div>

            <div className="kpi">
              <span>Low Risk</span>
              <h2 style={{ color: "#10b981" }}>
                {result.risk_distribution["Low Risk"] || 0}
              </h2>
            </div>

          </div>

          <section className="panel">

            <div className="batch-header">

              <h3>Customer Prediction Results</h3>

              <button
                className="download-button"
                onClick={downloadCSV}
              >
                <Download size={18} />
                Download All CSV
              </button>

            </div>

            <div className="table-controls">

              <div className="search-box">
                <Search size={18} />
                <input
                  aria-label="Search customer records"
                  placeholder="Search customer records..."
                  value={search}
                  onChange={event => {
                    setSearch(event.target.value);
                    setPage(0);
                  }}
                />
              </div>

              <select
                aria-label="Filter by risk level"
                value={riskFilter}
                onChange={event => {
                  setRiskFilter(event.target.value);
                  setPage(0);
                }}
              >
                <option value="All">All risk levels</option>
                <option>High Risk</option>
                <option>Medium Risk</option>
                <option>Low Risk</option>
              </select>
              <button type="button" className="subtle-button" onClick={() => {
                setSearch("");
                setRiskFilter("All");
                setPage(0);
              }}>Reset filters</button>

            </div>

            <div className="table-wrapper">

              <table>

                <thead>
                  <tr>
                    <th>Customer ID</th>
                    <th>Contract</th>
                    <th>Churn Probability</th>
                    <th>Prediction</th>
                    <th>Risk Level</th>
                  </tr>
                </thead>

                <tbody>

                  {visibleCustomers.map((customer, index) => (

                    <tr key={page * pageSize + index}>

                      <td>{customer.customerID || "—"}</td>

                      <td>{customer.Contract}</td>

                      <td>
                        {(customer.ChurnProbability * 100).toFixed(2)}%
                      </td>

                      <td>{customer.PredictedChurnLabel}</td>

                      <td>
                        <span
                          className={`risk-badge ${
                            customer.RiskLevel.split(" ")[0].toLowerCase()
                          }`}
                        >
                          {customer.RiskLevel}
                        </span>
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {filtered.length === 0 && (
              <p>No matching customer records.</p>
            )}

            <div className="pagination">

              <span>
                {filtered.length} matching customers
              </span>

              <button
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>

              <span>
                Page {page + 1} of {
                  Math.max(1, Math.ceil(filtered.length / pageSize))
                }
              </span>

              <button
                disabled={
                  (page + 1) * pageSize >= filtered.length
                }
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>

            </div>

          </section>

        </>
      )}

    </div>
  );
}