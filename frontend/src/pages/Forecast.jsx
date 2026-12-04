import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Forecast() {
  const { activeBusiness } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get("/ai/forecast")
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load forecasts."))
      .finally(() => setLoading(false));
  }, []);

  const currency = activeBusiness?.currency || "INR";
  const maxNext7 = data ? Math.max(...data.products.map((p) => p.next7Days), 1) : 1;

  return (
    <Layout title="Demand Forecasting">
      <div className="page-header">
        <div>
          <h1 className="page-title">Demand forecasting</h1>
          <p className="page-sub">
            Baseline forecast per product from a 7-day / 30-day weighted moving average with trend
            adjustment, computed from your real sales history. Confidence reflects how much sales
            history exists for that product.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}
      {loading && <div className="loading-block">Computing forecasts...</div>}

      {data && (
        <div className="panel animate-in">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Tomorrow</th>
                  <th className="num">Next 7 days</th>
                  <th className="num">Next 30 days</th>
                  <th>Trend</th>
                  <th style={{ width: 140 }}>7-day demand</th>
                  <th className="num">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {data.products.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ color: "var(--muted)" }}>
                      No products yet — add products and log some sales to see forecasts.
                    </td>
                  </tr>
                )}
                {data.products.map((p) => (
                  <tr key={p.productId}>
                    <td>{p.product}</td>
                    <td className="num">{p.tomorrow}</td>
                    <td className="num">{p.next7Days}</td>
                    <td className="num">{p.next30Days}</td>
                    <td>
                      <span className={"pill " + (p.trend > 1.05 ? "pill-emerald" : p.trend < 0.95 ? "pill-brick" : "pill-navy")}>
                        {p.trend > 1.05 ? "Rising" : p.trend < 0.95 ? "Falling" : "Steady"}
                      </span>
                    </td>
                    <td>
                      <div style={{ background: "var(--paper)", borderRadius: 4, height: 8, overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${Math.round((p.next7Days / maxNext7) * 100)}%`,
                            background: "var(--navy)",
                            height: "100%",
                          }}
                        />
                      </div>
                    </td>
                    <td className="num">{Math.round(p.confidence * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
