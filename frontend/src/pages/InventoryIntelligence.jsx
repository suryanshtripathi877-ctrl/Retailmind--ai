import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function InventoryIntelligence() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get("/ai/inventory-intelligence")
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load inventory intelligence."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Inventory Intelligence">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory intelligence</h1>
          <p className="page-sub">
            Stockout risk and reorder recommendations, and slow-moving stock detection — both derived
            from the demand forecast against current stock levels.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}
      {loading && <div className="loading-block">Analyzing inventory...</div>}

      {data && (
        <>
          <div className="panel animate-in" style={{ marginBottom: 16 }}>
            <div className="panel-header">
              <h3>Stockout risk & reorder recommendations</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="num">Current stock</th>
                    <th className="num">7-day forecast</th>
                    <th className="num">Stockout probability</th>
                    <th className="num">Recommended order</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stockoutRisks.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ color: "var(--muted)" }}>
                        No products at meaningful stockout risk right now.
                      </td>
                    </tr>
                  )}
                  {data.stockoutRisks.map((s) => (
                    <tr key={s.productId}>
                      <td>{s.product}</td>
                      <td className="num">{s.currentStock}</td>
                      <td className="num">{s.next7Days}</td>
                      <td className="num">
                        <span
                          className={
                            "pill " + (s.stockoutProbability > 0.75 ? "pill-brick" : s.stockoutProbability > 0.5 ? "pill-amber" : "pill-navy")
                          }
                        >
                          {Math.round(s.stockoutProbability * 100)}%
                        </span>
                      </td>
                      <td className="num">{s.recommendedOrder}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel animate-in" style={{ animationDelay: "0.2s" }}>
            <div className="panel-header">
              <h3>Slow-moving stock</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="num">Current stock</th>
                    <th className="num">30-day forecast</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slowMoving.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ color: "var(--muted)" }}>
                        No slow-moving products detected in the last 30 days.
                      </td>
                    </tr>
                  )}
                  {data.slowMoving.map((s) => (
                    <tr key={s.productId}>
                      <td>{s.product}</td>
                      <td className="num">{s.currentStock}</td>
                      <td className="num">{s.next30Days}</td>
                      <td>
                        <span className="pill pill-amber">Slow moving</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
