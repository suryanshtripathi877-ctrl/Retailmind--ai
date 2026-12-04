import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Anomalies() {
  const { activeBusiness } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .get(`/ai/anomalies?days=${days}`)
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load anomaly data."))
      .finally(() => setLoading(false));
  }, [days]);

  const currency = activeBusiness?.currency || "INR";
  const fmt = (v) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(v || 0);

  return (
    <Layout title="Loss & Anomaly Detection">
      <div className="page-header">
        <div>
          <h1 className="page-title">Loss & anomaly detection</h1>
          <p className="page-sub">
            Statistical outlier detection (z-score) over {data?.transactionsAnalyzed ?? "..."} transactions
            in the last {days} days — unusually large sales, steep discounts, and daily revenue spikes/drops.
          </p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {error && <div className="banner-error">{error}</div>}
      {loading && <div className="loading-block">Scanning transactions...</div>}

      {data && (
        <>
          <div className="panel animate-in" style={{ marginBottom: 16 }}>
            <div className="panel-header">
              <h3>Billing anomalies</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th className="num">Amount</th>
                    <th className="num">Normal range</th>
                    <th>Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {data.billingAnomalies.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ color: "var(--muted)" }}>
                        No statistically unusual transactions found.
                      </td>
                    </tr>
                  )}
                  {data.billingAnomalies.map((a) => (
                    <tr key={a.transactionId}>
                      <td>{new Date(a.date).toLocaleDateString()}</td>
                      <td>{a.product}</td>
                      <td className="num">{fmt(a.amount)}</td>
                      <td className="num">
                        {fmt(a.normalRange[0])}–{fmt(a.normalRange[1])}
                      </td>
                      <td>
                        <span className={"pill " + (a.risk === "HIGH" ? "pill-brick" : "pill-amber")}>{a.risk}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel animate-in" style={{ animationDelay: "0.15s" }}>
              <div className="panel-header">
                <h3>Unusual discounts</h3>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Product</th>
                      <th className="num">Discount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.unusualDiscounts.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--muted)" }}>
                          No unusually steep discounts found.
                        </td>
                      </tr>
                    )}
                    {data.unusualDiscounts.map((d) => (
                      <tr key={d.transactionId}>
                        <td>{new Date(d.date).toLocaleDateString()}</td>
                        <td>{d.product}</td>
                        <td className="num">{d.discountPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel animate-in" style={{ animationDelay: "0.2s" }}>
              <div className="panel-header">
                <h3>Daily revenue spikes & drops</h3>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="num">Revenue</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.salesSpikesAndDrops.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--muted)" }}>
                          No statistically unusual days found.
                        </td>
                      </tr>
                    )}
                    {data.salesSpikesAndDrops.map((d) => (
                      <tr key={d.date}>
                        <td>{d.date}</td>
                        <td className="num">{fmt(d.revenue)}</td>
                        <td>
                          <span className={"pill " + (d.type === "spike" ? "pill-emerald" : "pill-brick")}>
                            {d.type}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
