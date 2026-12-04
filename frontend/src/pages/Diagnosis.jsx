import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Diagnosis() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get(`/ai/diagnosis?days=${days}`)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't run diagnosis."))
      .finally(() => setLoading(false));
  }, [days]);

  return (
    <Layout title="Business Diagnosis">
      <div className="page-header">
        <div>
          <h1 className="page-title">Business diagnosis</h1>
          <p className="page-sub">
            Compares the last {days} days against the {days} days before that across categories,
            stockouts and average order value to trace revenue movement back to a cause.
          </p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {error && <div className="banner-error">{error}</div>}
      {loading && <div className="loading-block">Diagnosing...</div>}

      {data && (
        <>
          <div
            className="panel animate-in"
            style={{
              marginBottom: 16,
              borderLeft: `4px solid ${data.revenueChangePct < -2 ? "var(--brick)" : data.revenueChangePct > 2 ? "var(--emerald)" : "var(--line-strong)"}`,
            }}
          >
            <div className="panel-body">
              <div className="stat-label">Diagnosis</div>
              <p style={{ fontSize: 15, marginTop: 8, lineHeight: 1.6 }}>{data.primaryIssue}</p>
              <div style={{ display: "flex", gap: 20, marginTop: 14, fontSize: 13 }}>
                <span>
                  Revenue change:{" "}
                  <strong className={data.revenueChangePct < 0 ? "mono" : "mono"} style={{ color: data.revenueChangePct < 0 ? "var(--brick)" : "var(--emerald)" }}>
                    {data.revenueChangePct}%
                  </strong>
                </span>
                <span>
                  AOV change: <strong className="mono">{data.aovChangePct}%</strong>
                </span>
                <span>
                  Out-of-stock products: <strong className="mono">{data.outOfStockCount}</strong>
                </span>
              </div>
            </div>
          </div>

          {data.rootCauses.length > 0 && (
            <div className="panel animate-in" style={{ marginBottom: 16, animationDelay: "0.15s" }}>
              <div className="panel-header">
                <h3>Contributing factors</h3>
              </div>
              <div className="panel-body">
                {data.rootCauses.map((r, i) => (
                  <div key={i} style={{ padding: "10px 0", borderBottom: i < data.rootCauses.length - 1 ? "1px solid var(--line)" : "none" }}>
                    <strong>{r.factor}</strong>
                    <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 3 }}>{r.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="panel animate-in" style={{ animationDelay: "0.2s" }}>
            <div className="panel-header">
              <h3>Category revenue change</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th className="num">Current revenue</th>
                    <th className="num">Change vs. prior period</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categoryDeltas.map((c) => (
                    <tr key={c.category}>
                      <td>{c.category}</td>
                      <td className="num">{Math.round(c.currentRevenue).toLocaleString()}</td>
                      <td className="num">
                        <span className={"pill " + (c.change > 0 ? "pill-emerald" : c.change < 0 ? "pill-brick" : "pill-navy")}>
                          {c.change > 0 ? "+" : ""}
                          {c.change}%
                        </span>
                      </td>
                    </tr>
                  ))}
                  {data.categoryDeltas.length === 0 && (
                    <tr>
                      <td colSpan={3} style={{ color: "var(--muted)" }}>
                        No sales in this range yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
