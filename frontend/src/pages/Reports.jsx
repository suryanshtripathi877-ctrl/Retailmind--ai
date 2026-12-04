import { useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

function toCSV(rows, headers) {
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.map(escape).join(",")];
  rows.forEach((r) => lines.push(headers.map((h) => escape(r[h])).join(",")));
  return lines.join("\n");
}

function download(filename, content) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const exportSalesSummary = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.get(`/dashboard/summary?days=${days}`);
      const csv = toCSV(
        data.salesTrend.map((t) => ({ Date: t.date, Revenue: t.revenue, Orders: t.orders })),
        ["Date", "Revenue", "Orders"]
      );
      download(`sales-report-${days}d.csv`, csv);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't build the report.");
    } finally {
      setBusy(false);
    }
  };

  const downloadFile = async (url, filename, type) => {
    setBusy(true);
    setError("");
    try {
      const response = await api.get(url, { responseType: "blob" });
      const blob = new Blob([response.data], { type });
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't download the report.");
    } finally {
      setBusy(false);
    }
  };

  const exportProductPerformance = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.get(`/dashboard/summary?days=${days}`);
      const csv = toCSV(
        data.topProducts.map((p) => ({ Product: p.name, Category: p.category, UnitsSold: p.unitsSold, Revenue: p.revenue })),
        ["Product", "Category", "UnitsSold", "Revenue"]
      );
      download(`product-performance-${days}d.csv`, csv);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't build the report.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Reports">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-sub">Business intelligence exports with sales, product, AI and risk-ready report formats.</p>
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        <div className="panel">
          <div className="panel-body">
            <h3 style={{ marginBottom: 6 }}>Sales report</h3>
            <p className="field-hint" style={{ marginBottom: 14 }}>Daily revenue and order counts (CSV).</p>
            <button className="btn btn-primary btn-block" onClick={exportSalesSummary} disabled={busy}>
              {busy ? "Preparing..." : "Export CSV"}
            </button>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <h3 style={{ marginBottom: 6 }}>Product performance report</h3>
            <p className="field-hint" style={{ marginBottom: 14 }}>Top products by revenue and units sold (CSV).</p>
            <button className="btn btn-primary btn-block" onClick={exportProductPerformance} disabled={busy}>
              {busy ? "Preparing..." : "Export CSV"}
            </button>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <h3 style={{ marginBottom: 6 }}>AI business report</h3>
            <p className="field-hint" style={{ marginBottom: 14 }}>Download a management-ready business summary.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-primary" onClick={() => downloadFile(`/reports/pdf?days=${days}`, `retailmind-ai-report-${days}d.pdf`, "application/pdf")} disabled={busy}>PDF</button>
              <button className="btn" onClick={() => downloadFile(`/reports/excel?days=${days}`, `retailmind-ai-report-${days}d.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")} disabled={busy}>Excel</button>
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-body">
            <h3 style={{ marginBottom: 6 }}>Risk & alerts</h3>
            <p className="field-hint" style={{ marginBottom: 14 }}>Live stockout, low-stock and anomaly warnings are available through the alerts API.</p>
            <button className="btn btn-primary btn-block" onClick={async () => {
              try {
                const { data } = await api.get("/alerts");
                const rows = data.alerts || [];
                download(`risk-alerts-${days}d.csv`, toCSV(rows, ["type","severity","product","message","probability","amount"]));
              } catch (err) { setError(err.response?.data?.message || "Couldn't build the risk report."); }
            }}>Export Risk Alerts</button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
