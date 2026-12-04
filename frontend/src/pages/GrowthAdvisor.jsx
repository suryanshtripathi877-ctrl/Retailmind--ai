import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

const priorityPill = { High: "pill-brick", Medium: "pill-amber", Low: "pill-navy" };

export default function GrowthAdvisor() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get("/ai/growth-advisor")
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load recommendations."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Growth Advisor">
      <div className="page-header">
        <div>
          <h1 className="page-title">Growth advisor</h1>
          <p className="page-sub">
            Recommendations ranked by priority, built from the demand forecast, inventory signals and
            business diagnosis — each with its supporting data.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}
      {loading && <div className="loading-block">Building recommendations...</div>}

      {data && data.recommendations.length === 0 && !loading && (
        <div className="empty-state">
          <h3>No recommendations yet</h3>
          <p>Log more sales and inventory data so the advisor has enough signal to work with.</p>
        </div>
      )}

      {data && data.recommendations.length > 0 && (
        <div className="stat-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
          {data.recommendations.map((r, i) => (
            <div key={i} className="panel animate-in" style={{ animationDelay: `${i * 0.06}s` }}>
              <div className="panel-body">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <h3 style={{ fontSize: 15 }}>{r.title}</h3>
                  <span className={"pill " + priorityPill[r.priority]}>{r.priority}</span>
                </div>
                <p style={{ fontSize: 13.5, color: "var(--ink-soft)", marginBottom: 8 }}>{r.reason}</p>
                <p style={{ fontSize: 12.5, color: "var(--muted)" }} className="mono">
                  {r.supportingData}
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 11.5, color: "var(--muted)" }}>
                  <span>Confidence: {Math.round(r.confidence * 100)}%</span>
                  <span>{r.timeHorizon}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
