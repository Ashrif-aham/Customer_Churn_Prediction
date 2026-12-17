import { useEffect, useState } from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

interface Segment {
  Segment: string;
  Customers: number;
  Churned: number;
  ChurnRate: number;
}

type SegmentKey =
  "contract" | "internet" | "payment" | "tenure" | "support";

interface Analytics {
  total_customers: number;
  churned_customers: number;
  churn_rate: number;
  high_risk_monthly_charges: number;
  contract: Segment[];
  internet: Segment[];
  payment: Segment[];
  tenure: Segment[];
  support: Segment[];
}

const categories: Record<SegmentKey, string> = {
  contract: "Contract Type",
  internet: "Internet Service",
  payment: "Payment Method",
  tenure: "Customer Tenure",
  support: "Technical Support"
};

export default function BusinessAnalytics() {

  const [data, setData] = useState<Analytics | null>(null);
  const [selected, setSelected] = useState<SegmentKey>("contract");
  const [error, setError] = useState("");

  useEffect(() => {

    fetch(`${API_URL}/api/analytics`)
      .then(response => {
        if (!response.ok) {
          throw new Error("Unable to retrieve analytics.");
        }

        return response.json();
      })
      .then(setData)
      .catch(() => {
        setError("Unable to connect to the analytics API.");
      });

  }, []);

  if (error) return <div className="error">{error}</div>;

  if (!data) return <div className="panel">Loading analytics...</div>;

  const chartData = [...data[selected]].sort(
    (a, b) => b.ChurnRate - a.ChurnRate
  );

  const highestRiskSegment = chartData[0];

  return (
    <div className="business-page">

      <div className="kpi-grid">

        <div className="kpi">
          <span>Total Customers</span>
          <h2>{data.total_customers.toLocaleString()}</h2>
        </div>

        <div className="kpi">
          <span>Historical Churned Customers</span>
          <h2>{data.churned_customers.toLocaleString()}</h2>
        </div>

        <div className="kpi">
          <span>Historical Churn Rate</span>
          <h2>{data.churn_rate}%</h2>
        </div>

        <div className="kpi">
          <span>High-Risk Monthly Charges (Test Set)</span>
          <h2>
            {data.high_risk_monthly_charges.toLocaleString()}
          </h2>
        </div>

      </div>

      <section className="panel">

        <div className="analytics-header">
          <h3>Customer Churn by Segment</h3>

          <select
            value={selected}
            onChange={event =>
              setSelected(event.target.value as SegmentKey)
            }
          >

            {Object.entries(categories).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}

          </select>
        </div>

        <ResponsiveContainer width="100%" height={380}>

          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ left: 10, right: 25 }}
          >

            <CartesianGrid strokeDasharray="3 3" horizontal={false} />

            <XAxis
              type="number"
              domain={[0, 100]}
              unit="%"
            />

            <YAxis
              type="category"
              dataKey="Segment"
              width={150}
            />

            <Tooltip />

            <Bar
              dataKey="ChurnRate"
              name="Churn Rate (%)"
              radius={[0, 12, 12, 0]}
              barSize={44}
              animationDuration={700}
            >

              {chartData.map(item => (
                <Cell
                  key={item.Segment}
                  fill={
                    item.ChurnRate >= 40
                      ? "#ef4444"
                      : item.ChurnRate >= 25
                      ? "#f59e0b"
                      : "#10b981"
                  }
                />
              ))}

            </Bar>

          </BarChart>

        </ResponsiveContainer>

        {highestRiskSegment && (
          <div className="recommendation">

            <strong>Key Business Insight</strong>

            <p>
              {highestRiskSegment.Segment} has the highest observed
              churn rate within the selected category at{" "}
              <strong>{highestRiskSegment.ChurnRate}%</strong>.
              This segment may benefit from targeted retention analysis.
            </p>

          </div>
        )}

      </section>

      <section className="panel">

        <h3>Segment Performance Details</h3>

        <div className="table-wrapper">

          <table>

            <thead>
              <tr>
                <th>Customer Segment</th>
                <th>Total Customers</th>
                <th>Churned Customers</th>
                <th>Churn Rate</th>
              </tr>
            </thead>

            <tbody>

              {chartData.map(item => (

                <tr key={item.Segment}>
                  <td>{item.Segment}</td>
                  <td>{item.Customers}</td>
                  <td>{item.Churned}</td>
                  <td>{item.ChurnRate}%</td>
                </tr>

              ))}

            </tbody>

          </table>

        </div>

      </section>

    </div>
  );
}