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
  RefreshCw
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

  const riskData = dashboard
    ? [
        { name: "Low Risk", value: dashboard.low_risk, color: "#10b981" },
        { name: "Medium Risk", value: dashboard.medium_risk, color: "#f59e0b" },
        { name: "High Risk", value: dashboard.high_risk, color: "#ef4444" }
      ]
    : [];

  const modelData = models.map(model => ({
    name: model.Model,
    Accuracy: Number((model.Accuracy * 100).toFixed(2)),
    Recall: Number((model.Recall * 100).toFixed(2)),
    "ROC-AUC": Number((model.ROC_AUC * 100).toFixed(2))
  }));

  return (
    <div className="app">

      <aside className="sidebar">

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
            onClick={() => setPage("Overview")}
          >
            <LayoutDashboard size={19} />
            Overview
          </button>

          <button
            className={page === "Models" ? "nav active" : "nav"}
            onClick={() => setPage("Models")}
          >
            <BarChart3 size={19} />
            Model Performance
          </button>

          <button
            className={page === "Prediction" ? "nav active" : "nav"}
            onClick={() => setPage("Prediction")}
          >
            <Users size={19} />
            Customer Prediction
          </button>
          <button
            className={page === "Batch" ? "nav active" : "nav"}
            onClick={() => setPage("Batch")}
          >
            <BarChart3 size={19} />
            Batch Prediction
          </button>
          <button
            className={page === "Analytics" ? "nav active" : "nav"}
            onClick={() => setPage("Analytics")}
          >
            <BarChart3 size={19} />
            Business Analytics
          </button>
          <button
            className={page === "Cloud" ? "nav active" : "nav"}
            onClick={() => setPage("Cloud")}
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
          <div>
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

          <button className="refresh" onClick={loadData}>
            <RefreshCw size={17} />
            Refresh
          </button>
        </header>

        {loading && <div className="panel">Loading analytics...</div>}

        {error && <div className="error">{error}</div>}
        {page === "Prediction" && <Prediction />}
        {page === "Batch" && <BatchPrediction />}     
        {page === "Analytics" && <BusinessAnalytics />} 
        {page === "Cloud" && <CloudPipeline />}
        {(page === "Overview" || page === "Models") &&!loading && !error && dashboard && (
          <>
            {page === "Overview" && (
              <>
                <div className="kpi-grid">

                  <div className="kpi">
                    <Users color="#2563eb" />
                    <span>Test Customers</span>
                    <h2>{dashboard.total_customers.toLocaleString()}</h2>
                  </div>

                  <div className="kpi">
                    <Activity color="#8b5cf6" />
                    <span>Actual Churn Rate</span>
                    <h2>{dashboard.actual_churn_rate}%</h2>
                  </div>

                  <div className="kpi">
                    <AlertTriangle color="#ef4444" />
                    <span>High-Risk Customers</span>
                    <h2>{dashboard.high_risk}</h2>
                  </div>

                  <div className="kpi">
                    <ShieldCheck color="#10b981" />
                    <span>Low-Risk Customers</span>
                    <h2>{dashboard.low_risk}</h2>
                  </div>

                </div>

                <div className="chart-grid">

                  <section className="panel">
                    <h3>Customer Risk Distribution</h3>

                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={riskData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={70}
                          outerRadius={110}
                          paddingAngle={4}
                        >
                          {riskData.map(item => (
                            <Cell
                              key={item.name}
                              fill={item.color}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>

                  </section>

                  <section className="panel">
                    <h3>Customer Risk Segments</h3>

                    {riskData.map(item => (
                      <div className="risk-row" key={item.name}>

                        <div className="risk-label">
                          <span>{item.name}</span>
                          <strong>{item.value}</strong>
                        </div>

                        <div className="progress-track">
                          <div
                            style={{
                              width: `${
                                item.value / dashboard.total_customers * 100
                              }%`,
                              background: item.color
                            }}
                          />
                        </div>

                        <small>
                          {(item.value / dashboard.total_customers * 100).toFixed(1)}%
                        </small>

                      </div>
                    ))}

                  </section>

                </div>
              </>
            )}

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
          </>
        )}

      </main>
    </div>
  );
}

export default App;