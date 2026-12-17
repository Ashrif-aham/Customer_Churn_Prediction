import Prediction from "./Prediction";
import BatchPrediction from "./BatchPrediction";
import BusinessAnalytics from "./BusinessAnalytics";
import { useEffect, useState } from "react";
import CloudPipeline from "./CloudPipeline";
import {
  Activity,
  LayoutDashboard,
  Users,
  AlertTriangle,
  ShieldCheck,
  BarChart3,
  RefreshCw,
  Menu,
  
} from "lucide-react";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend
} from "recharts";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

interface Dashboard {
  total_customers: number;
  actual_churn_rate: number;
  predicted_churn: number;
  high_risk: number;
  medium_risk: number;
  low_risk: number;
}

interface CloudRun {
  run_id: string;
  status: string;
  timestamp: string;
  input_file: string;
  execution_environment?: string;
  total_customers: number;
  risk_distribution: Record<string, number>;
}

interface CloudRuns {
  latest_run: CloudRun | null;
  runs: CloudRun[];
}

interface ModelMetric {
  Model: string;
  Accuracy: number;
  Precision: number;
  Recall: number;
  F1_Score: number;
  ROC_AUC: number;
}

function App() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [models, setModels] = useState<ModelMetric[]>([]);
  const [page, setPage] = useState("Overview");
  const [overviewSource, setOverviewSource] = useState<"baseline" | "cloud">("baseline");
  const [cloudRun, setCloudRun] = useState<CloudRun | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState("");
  const [cloudRefreshKey, setCloudRefreshKey] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedRisk, setSelectedRisk] = useState<string | null>(null);
  const [hoverRisk, setHoverRisk] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function changePage(nextPage: string) {
  setSelectedRisk(null);
  setHoverRisk(null);
  setPage(nextPage);
  setSidebarOpen(false);
}

  function refreshPage() {
    setSelectedRisk(null);
    setHoverRisk(null);
    if (page === "Overview" && overviewSource === "cloud") {
      setCloudRefreshKey(key => key + 1);
    } else if (page === "Overview" || page === "Models") {
      void loadData();
    } else {
      setRefreshKey(key => key + 1);
    }
  }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [dashboardResponse, modelResponse] = await Promise.all([
        fetch(`${API_URL}/api/dashboard`),
        fetch(`${API_URL}/api/models/performance`)
      ]);

      if (!dashboardResponse.ok || !modelResponse.ok) {
        throw new Error("Unable to retrieve dashboard data.");
      }

      setDashboard(await dashboardResponse.json());
      setModels(await modelResponse.json());

    } catch {
      setError("Unable to connect to FastAPI. Check the backend server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  // Poll only while the live overview is active. No upload or Lambda invocation occurs here.
  useEffect(() => {
    if (page !== "Overview" || overviewSource !== "cloud") return;

    const controller = new AbortController();
    let inFlight = false;
    setCloudLoading(true);
    setCloudError("");
    setCloudRun(null);

    async function loadLatestRun() {
      if (controller.signal.aborted || inFlight) return;
      inFlight = true;
      try {
        const response = await fetch(`${API_URL}/api/cloud/runs`, {
          signal: controller.signal
        });
        if (!response.ok) throw new Error("Unable to retrieve cloud results.");
        const result: CloudRuns = await response.json();
        if (controller.signal.aborted) return;
        const latest = result.latest_run?.status === "SUCCESS"
          ? result.latest_run
          : result.runs.find(run => run.status === "SUCCESS") ?? null;
        setCloudRun(latest);
        setCloudError("");
      } catch {
        if (!controller.signal.aborted) {
          setCloudError("Unable to refresh cloud results. Check the FastAPI AWS connection and try Refresh.");
        }
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setCloudLoading(false);
      }
    }

    void loadLatestRun();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadLatestRun();
    }, 30000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [page, overviewSource, cloudRefreshKey]);

  const overviewData = overviewSource === "baseline" ? dashboard : cloudRun ? {
    total_customers: cloudRun.total_customers,
    actual_churn_rate: null,
    high_risk: cloudRun.risk_distribution["High Risk"] ?? 0,
    medium_risk: cloudRun.risk_distribution["Medium Risk"] ?? 0,
    low_risk: cloudRun.risk_distribution["Low Risk"] ?? 0
  } : null;

  const needsBaseline = page === "Models" || (page === "Overview" && overviewSource === "baseline");

  const riskData = overviewData
    ? [
        { name: "Low Risk", value: overviewData.low_risk, color: "#10b981" },
        { name: "Medium Risk", value: overviewData.medium_risk, color: "#f59e0b" },
        { name: "High Risk", value: overviewData.high_risk, color: "#ef4444" }
      ]
    : [];

  const activeRisk = riskData.find(item => item.name === (hoverRisk || selectedRisk));
  const totalRisk = riskData.reduce((sum, item) => sum + item.value, 0);
  const riskPercent = (value: number) => totalRisk ? (value / totalRisk * 100).toFixed(1) : "0.0";
  const toggleRisk = (name: string) => setSelectedRisk(previous => previous === name ? null : name);

  const modelData = models.map(model => ({
    name: model.Model,
    Accuracy: Number((model.Accuracy * 100).toFixed(2)),
    Recall: Number((model.Recall * 100).toFixed(2)),
    "ROC-AUC": Number((model.ROC_AUC * 100).toFixed(2))
  }));

  return (
    <div className="app">

     
      <aside
        id="dashboard-sidebar"
        className="sidebar"
        hidden={!sidebarOpen}
      >

        <div className="brand">
          <Activity size={28} />
          <div>
            <h2>ChurnIQ</h2>
            <span>Retention Analytics</span>
          </div>
        </div>

        <nav>
          <button
            className={page === "Overview" ? "nav active" : "nav"}
            onClick={() => changePage("Overview")}
          >
            <LayoutDashboard size={19} />
            Overview
          </button>

          <button
            className={page === "Models" ? "nav active" : "nav"}
            onClick={() => changePage("Models")}
          >
            <BarChart3 size={19} />
            Model Performance
          </button>

          <button
            className={page === "Prediction" ? "nav active" : "nav"}
            onClick={() => changePage("Prediction")}
          >
            <Users size={19} />
            Customer Prediction
          </button>
          <button
            className={page === "Batch" ? "nav active" : "nav"}
            onClick={() => changePage("Batch")}
          >
            <BarChart3 size={19} />
            Batch Prediction
          </button>
          <button
            className={page === "Analytics" ? "nav active" : "nav"}
            onClick={() => changePage("Analytics")}
          >
            <BarChart3 size={19} />
            Business Analytics
          </button>
          <button
            className={page === "Cloud" ? "nav active" : "nav"}
            onClick={() => changePage("Cloud")}
          >
            <Activity size={19} />
            Cloud Pipeline
          </button>

        </nav>

        <div className="connection">
          <span className={error ? "status-dot offline" : "status-dot"} />
          {error ? "API disconnected" : loading ? "Connecting..." : "API connected"}
        </div>

      </aside>

      <main className="main">

        <header className="header">
                {!sidebarOpen && (
        <button
          className="sidebar-toggle"
          onClick={() => setSidebarOpen(true)}
          aria-controls="dashboard-sidebar"
          aria-label="Open sidebar"
          title="Open sidebar"
        >
          <Menu size={22} />
        </button>
      )}

            <div className="header-title">
            <h1>
             {page === "Overview"
              ? "Customer Churn Overview"
              : page === "Prediction"
              ? "Customer Churn Prediction"
              : page === "Batch"
              ? "Batch Customer Prediction"
              : page === "Analytics"
              ? "Business Analytics"
              : page === "Cloud"
              ? "AWS Cloud Pipeline"
              : "Model Performance"}
            </h1>

            <p>Telecom customer retention analytics</p>
          </div>

        {page !== "Prediction" && page !== "Cloud" && ( 
        <button className="refresh" onClick={refreshPage}>
          <RefreshCw size={17} />
          Refresh
        </button>
)}
        </header>

        {page === "Overview" && (
          <section className="panel overview-source">
            <div className="overview-source-info" aria-live="polite">
              <h3>{overviewSource === "baseline" ? "Baseline model evaluation" : "Latest completed cloud run"}</h3>
              {overviewSource === "baseline" ? (
                <p>Held-out test dataset used to evaluate the trained model.</p>
              ) : cloudRun ? (
                <>
                  <p><strong>{cloudRun.input_file.split("/").pop()}</strong></p>
                  <p>{cloudRun.execution_environment || "Python + S3"} · {new Date(cloudRun.timestamp).toLocaleString()}</p>
                </>
              ) : (
                <p>Shows the latest successful prediction results stored in Amazon S3.</p>
              )}
            </div>
            <div className="overview-source-actions">
              <label htmlFor="overview-source">Dataset</label>
              <select id="overview-source" value={overviewSource}
                onChange={event => {
                  setSelectedRisk(null);
                  setHoverRisk(null);
                  setOverviewSource(event.target.value as "baseline" | "cloud");
                }}>
                <option value="baseline">Baseline Test Dataset</option>
                <option value="cloud">Latest Cloud Dataset</option>
              </select>
              {overviewSource === "cloud" && (
                <small>Auto-refreshes every 30 seconds while visible.</small>
              )}
            </div>
          </section>
        )}
        {needsBaseline && loading && <div className="panel">Loading analytics...</div>}
        {needsBaseline && error && <div className="error">{error}</div>}
        {page === "Overview" && overviewSource === "cloud" && (
          <>
            {cloudLoading && <div className="panel">Loading cloud prediction results...</div>}
            {cloudError && <div className="error" role="alert">{cloudError}{cloudRun ? " Showing the last retrieved run." : ""}</div>}
            {!cloudLoading && !cloudError && !cloudRun && (
              <div className="panel">No successful cloud runs yet. Upload a dataset in Cloud Pipeline.</div>
            )}
          </>
        )}
        {page === "Prediction" && <Prediction key={refreshKey} />}
        {page === "Batch" && <BatchPrediction key={refreshKey} />}     
        {page === "Analytics" && <BusinessAnalytics key={refreshKey} />} 
        {page === "Cloud" && <CloudPipeline key={refreshKey} />}
        {(page === "Overview" || page === "Models") && (
          <>
            {page === "Overview" && overviewData && (overviewSource === "cloud" || (!loading && !error)) && (
              <>
                
                <div className={"kpi-grid overview-kpis" + (overviewSource === "cloud" ? " cloud-overview-kpis" : "")}>
                  <div className="kpi">
                    <Users color="#2563eb" />
                    <span>{overviewSource === "cloud" ? "Processed Customers" : "Test Customers"}</span>
                    <h2>{overviewData.total_customers.toLocaleString()}</h2>
                  </div>

                  <div className="kpi">
                    <Activity color="#8b5cf6" />
                    <span>{overviewSource === "cloud" ? "Medium-Risk Customers" : "Actual Churn Rate"}</span>
                    <h2>{overviewSource === "cloud"
                      ? overviewData.medium_risk.toLocaleString()
                      : `${overviewData.actual_churn_rate}%`}</h2>
                  </div>

                  <div className="kpi">
                    <AlertTriangle color="#ef4444" />
                    <span>High-Risk Customers</span>
                    <h2>{overviewData.high_risk.toLocaleString()}</h2>
                  </div>

                  <div className="kpi">
                    <ShieldCheck color="#10b981" />
                    <span>Low-Risk Customers</span>
                    <h2>{overviewData.low_risk.toLocaleString()}</h2>
                  </div>

                </div>

                <div className="chart-grid risk-charts">
                  <section className="panel risk-chart-card">
                    <div className="risk-card-header">
                      <h3>Customer Risk Distribution</h3>
                      {selectedRisk && (
                        <button className="subtle-button" onClick={() => {
                          setSelectedRisk(null);
                          setHoverRisk(null);
                        }}>Show all</button>
                      )}
                    </div>

                    <div className="risk-donut">
                      <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                          <Pie
                            data={riskData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius="66%"
                            outerRadius="94%"
                            paddingAngle={3}
                            cornerRadius={7}
                            stroke="none"
                            onMouseEnter={(_, index) => setHoverRisk(riskData[index]?.name ?? null)}
                            onMouseLeave={() => setHoverRisk(null)}
                            onClick={(_, index) => {
                              const item = riskData[index];
                              if (item) toggleRisk(item.name);
                            }}
                          >
                            {riskData.map(item => (
                              <Cell key={item.name} fill={item.color}
                                opacity={!activeRisk || activeRisk.name === item.name ? 1 : 0.23}
                                style={{ cursor: "pointer", transition: "opacity 180ms ease" }}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="donut-center">
                        <strong style={{ color: activeRisk?.color }}>
                          {activeRisk ? activeRisk.value.toLocaleString() : totalRisk.toLocaleString()}
                        </strong>
                        <span>{activeRisk ? activeRisk.name : overviewSource === "cloud" ? "Processed customers" : "Test customers"}</span>
                        {activeRisk && <small>{riskPercent(activeRisk.value)}% of total</small>}
                      </div>
                    </div>
                    <p className="risk-hint">Select a risk segment to explore it.</p>
                  </section>

                  <section className="panel risk-chart-card">
                    <h3>Customer Risk Segments</h3>
                    <div className="risk-segment-list">
                      {riskData.map(item => (
                        <button type="button"
                          className={"risk-segment" + (activeRisk?.name === item.name ? " highlighted" : "")}
                          key={item.name}
                          aria-pressed={selectedRisk === item.name}
                          onClick={() => toggleRisk(item.name)}
                          onMouseEnter={() => setHoverRisk(item.name)}
                          onMouseLeave={() => setHoverRisk(null)}
                          onFocus={() => setHoverRisk(item.name)}
                          onBlur={() => setHoverRisk(null)}
                        >
                          <div className="risk-label">
                            <span><i style={{ background: item.color }} />{item.name}</span>
                            <strong>{item.value.toLocaleString()}</strong>
                          </div>
                          <div className="progress-track">
                            <div style={{ width: riskPercent(item.value) + "%", background: item.color }} />
                          </div>
                          <small>{riskPercent(item.value)}% of customers</small>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              </>
            )}
            
            {page === "Models" && !loading && !error && (
  <section className="panel model-panel">              
              <h3>Machine Learning Model Comparison</h3>

              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={modelData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} unit="%" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Accuracy" fill="#2563eb" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Recall" fill="#10b981" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="ROC-AUC" fill="#8b5cf6" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>

              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Accuracy</th>
                      <th>Precision</th>
                      <th>Recall</th>
                      <th>F1 Score</th>
                      <th>ROC-AUC</th>
                    </tr>
                  </thead>

                  <tbody>
                    {models.map(model => (
                      <tr key={model.Model}>
                        <td>{model.Model}</td>
                        <td>{(model.Accuracy * 100).toFixed(2)}%</td>
                        <td>{(model.Precision * 100).toFixed(2)}%</td>
                        <td>{(model.Recall * 100).toFixed(2)}%</td>
                        <td>{(model.F1_Score * 100).toFixed(2)}%</td>
                        <td>{(model.ROC_AUC * 100).toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </section>
          
        )}
        </>
      )}
      </main>
    </div>
  );
}

export default App;