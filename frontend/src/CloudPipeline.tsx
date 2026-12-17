import { useEffect, useState, useCallback } from "react";
import { Cloud, Upload, RefreshCw, CheckCircle } from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

interface PipelineRun {
  run_id: string;
  status: string;
  timestamp: string;
  execution_environment?: string;
  model: string;
  total_customers: number;
  risk_distribution: Record<string, number>;
  input_file: string;
  output_file: string;
}

interface CloudData {
  total_runs: number;
  latest_run: PipelineRun | null;
  runs: PipelineRun[];
}

export default function CloudPipeline() {

  const [data, setData] = useState<CloudData | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingKey, setPendingKey] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadRuns = useCallback(async () => {

    try {

      const response = await fetch(`${API_URL}/api/cloud/runs`);

      if (!response.ok) {
        throw new Error("Unable to retrieve AWS pipeline results.");
      }

      setData(await response.json());
      setError("");

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "AWS connection failed."
      );
    }

  }, []);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const completedRun = data?.runs.find(
    run => run.input_file === pendingKey
  );
  useEffect(() => {
  if (completedRun) {
    setFile(null);
    setMessage("");
  }
}, [completedRun]);

  // Automatically refresh after uploading a dataset
  useEffect(() => {

    if (!pendingKey || completedRun) return;

    let attempts = 0;

    const timer = setInterval(() => {

      attempts += 1;

      void loadRuns();

      if (attempts >= 18) {
        clearInterval(timer);
        setMessage(
          "Automatic refresh stopped. Check CloudWatch or refresh manually."
        );
      }

    }, 5000);

    return () => clearInterval(timer);

  }, [pendingKey, completedRun, loadRuns]);


  async function uploadDataset() {

    if (!file) return;

    setUploading(true);
    setError("");
    setMessage("");
    setPendingKey("");

    const formData = new FormData();
    formData.append("file", file);

    try {

      const response = await fetch(
        `${API_URL}/api/cloud/upload`,
        {
          method: "POST",
          body: formData
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Upload failed.");
      }

      setPendingKey(result.input_file);

      setMessage(
        "Dataset uploaded to S3. Waiting for AWS Lambda..."
      );

      void loadRuns();

    } catch (err) {

      setError(
        err instanceof Error ? err.message : "Cloud upload failed."
      );

    } finally {
      setUploading(false);
    }
  }

const latest = completedRun;
  return (
    <div className="batch-page">

      <section className="panel">

        <h3>
          <Cloud size={22} /> AWS Cloud Pipeline
        </h3>

        <div className="pipeline-flow">

          {[
            "Amazon S3",
            "S3 Event",
            "AWS Lambda",
            "ML Prediction",
            "S3 Results"
          ].map(stage => (
            <div className="pipeline-stage" key={stage}>
              <CheckCircle size={18} />
              {stage}
            </div>
          ))}

        </div>

      </section>

      <section className="panel">

        <h3>Upload Dataset to Cloud</h3>

        <label className="upload-zone">

          <Upload size={36} color="#2563eb" />

          <strong>
            {file ? file.name : "Choose customer CSV"}
          </strong>

          <span>Upload directly to Amazon S3</span>

          <input
            type="file"
            accept=".csv"
            className="upload-input"
            disabled={uploading}
            onChange={event => {
            const selectedFile = event.target.files?.[0];

            if (!selectedFile) return;

            setFile(selectedFile);
            setPendingKey("");
            setMessage("");
            setError("");

            event.target.value = "";
            }}
          />

        </label>

        <button
          className="predict-button"
          disabled={!file || uploading || (!!pendingKey && !completedRun)}
          onClick={uploadDataset}
        >
          {uploading ? "Uploading..." : "Run Cloud Pipeline"}
        </button>

        

        {completedRun ? (
          <div className="recommendation">
            ✅ Your uploaded dataset was processed successfully by AWS Lambda.
          </div>
        ) : message && (
          <div className="recommendation">{message}</div>
        )}

        {error && <p className="error">{error}</p>}

      </section>

      {latest && (

        <>

          <section className="panel">

           <h3>Current Dataset Prediction Results</h3>

            <p>Run ID: {latest.run_id}</p>
            <p>
            Dataset: <strong>{latest.input_file.split("/").pop()}</strong>
            </p>
            <p>
              Execution environment:{" "}
              {latest.execution_environment || "Python + S3"}
            </p>

            <span className="risk-badge low">
              {latest.status}
            </span>

          </section>

          <div className="kpi-grid">

            <div className="kpi">
              <span>Processed Customers</span>
              <h2>{latest.total_customers.toLocaleString()}</h2>
            </div>

            <div className="kpi">
              <span>High Risk</span>
              <h2 style={{ color: "#ef4444" }}>
                {latest.risk_distribution["High Risk"] || 0}
              </h2>
            </div>

            <div className="kpi">
              <span>Medium Risk</span>
              <h2 style={{ color: "#f59e0b" }}>
                {latest.risk_distribution["Medium Risk"] || 0}
              </h2>
            </div>

            <div className="kpi">
              <span>Low Risk</span>
              <h2 style={{ color: "#10b981" }}>
                {latest.risk_distribution["Low Risk"] || 0}
              </h2>
            </div>

          </div>

        </>

      )}

      <section className="panel">

        <div className="batch-header">

          <h3>Pipeline Execution History</h3>

          <button
            className="refresh"
            onClick={() => void loadRuns()}
          >
            <RefreshCw size={17} /> Refresh
          </button>

        </div>

        <p>Total recorded runs: {data?.total_runs || 0}</p>

        <div className="table-wrapper">

          <table>

            <thead>
              <tr>
                <th>Execution Time</th>
                <th>Dataset Name</th>
                <th>Environment</th>
                <th>Customers</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>

              {data?.runs.map(run => (

                <tr key={run.run_id}>

                  <td>
                    {new Date(run.timestamp).toLocaleString()}
                  </td>
                  <td>{run.input_file.split("/").pop()}</td>  
                  <td>{run.execution_environment || "Python + S3"}</td>

                  <td>{run.total_customers}</td>

                  <td>
                    <span className="risk-badge low">
                      {run.status}
                    </span>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      </section>

    </div>
  );
}