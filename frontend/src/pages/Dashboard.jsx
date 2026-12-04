import { useEffect, useState, useRef } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import Layout from "../components/Layout";
import AnimatedNumber from "../components/AnimatedNumber";
import ThreeBackground from "../components/ThreeBackground";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const POLL_MS = 30000;

function fmtMoney(value, currency) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function trendDirection(pct) {
  if (pct > 0.5) return "up";
  if (pct < -0.5) return "down";
  return "flat";
}

function GlassTile({ className = "", navy = false, icon, label, children, style }) {
  const ref = useRef(null);

  const onMouseMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * 13).toFixed(2)}deg) rotateY(${(x * 15).toFixed(
      2
    )}deg) translateZ(18px) scale(1.02)`;
  };

  const onMouseLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)";
  };

  return (
    <div
      ref={ref}
      className={`glass-tile ${navy ? "glass-tile-navy" : ""} ${className}`}
      style={style}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      {(icon || label) && (
        <div className="glass-tile-header">
          <div className="stat-label">{label}</div>
          {icon && <div className="glass-tile-icon">{icon}</div>}
        </div>
      )}
      <div className="glass-tile-body">{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const { activeBusiness, activeBusinessId } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // live = server-sent stream connected; reconnecting = stream dropped and retrying;
  // polling = streaming unavailable, refreshing on an interval instead.
  const [mode, setMode] = useState("connecting");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [shopCopied, setShopCopied] = useState(false);

  const downloadBackup = async () => {
    try {
      const { data: blob } = await api.get("/backup", { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `retailmind-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Backup nahi ho paaya. Ye sirf owner ke liye hai.");
    }
  };

  const exportCsv = async () => {
    try {
      const { data: blob } = await api.get(`/sales/export.csv?days=${days}`, { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales-last-${days}-days.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Export nahi ho paaya. Ye feature owner aur manager ke liye hai.");
    }
  };

  useEffect(() => {
    if (!activeBusinessId) {
      setLoading(false);
      setError("No business selected. Choose one in the top bar.");
      return;
    }

    let cancelled = false;
    let source = null;
    let pollTimer = null;
    const token = localStorage.getItem("rm_token") || "";

    const apply = (payload) => {
      if (cancelled) return;
      setData(payload);
      setError("");
      setLoading(false);
      setUpdatedAt(new Date());
    };

    const fail = (err) => {
      if (cancelled) return;
      setLoading(false);
      setError(
        err.response?.data?.message ||
          "Couldn't reach the server. Make sure the backend is running on port 5000."
      );
    };

    const fetchOnce = () =>
      api
        .get(`/dashboard/summary?days=${days}`)
        .then(({ data: payload }) => apply(payload))
        .catch(fail);

    const startPolling = () => {
      if (cancelled) return;
      setMode("polling");
      fetchOnce();
      pollTimer = setInterval(() => {
        if (!document.hidden) fetchOnce();
      }, POLL_MS);
    };

    setLoading(true);
    setData(null);
    fetchOnce();

    if (typeof EventSource === "undefined") {
      startPolling();
    } else {
      const qs = new URLSearchParams({
        days: String(days),
        token,
        businessId: String(activeBusinessId),
      });
      source = new EventSource(`/api/dashboard/stream?${qs.toString()}`);

      source.addEventListener("connected", () => !cancelled && setMode("live"));
      source.addEventListener("summary", (e) => {
        if (cancelled) return;
        apply(JSON.parse(e.data));
        setMode("live");
      });
      source.addEventListener("dashboard-error", (e) => {
        if (cancelled) return;
        try {
          setError(JSON.parse(e.data).message || "Dashboard update failed.");
        } catch {
          setError("Dashboard update failed.");
        }
      });
      source.onerror = () => {
        if (cancelled) return;
        if (source.readyState === EventSource.CLOSED) {
          // Rejected by the server (e.g. expired login): fall back to polling.
          source.close();
          source = null;
          startPolling();
        } else {
          setMode("reconnecting"); // EventSource retries automatically
        }
      };
    }

    return () => {
      cancelled = true;
      if (source) source.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [days, activeBusinessId, retryKey]);

  const currency = activeBusiness?.currency;
  const revDir = data ? trendDirection(data.kpis.revenueGrowth) : "flat";
  const ordDir = data ? trendDirection(data.kpis.ordersGrowth) : "flat";

  return (
    <Layout title="Dashboard">
      <div className="dash-hero">
        <ThreeBackground height={260} />
        <div className="dash-hero-content">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <div className="dash-hero-eyebrow">Business overview</div>
              <h1>{activeBusiness?.name}</h1>
              <p>
                {activeBusiness?.type} · last {days} days
              </p>
            </div>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>
      </div>

      <div className="dash-status">
        <span className={`live-badge live-${mode}`}>
          <span className="live-dot" />
          {mode === "live"
            ? "Live"
            : mode === "reconnecting"
            ? "Reconnecting…"
            : mode === "polling"
            ? "Auto-refresh every 30s"
            : "Connecting…"}
        </span>
        {updatedAt && <span className="dash-updated">Updated {updatedAt.toLocaleTimeString()}</span>}
        <button className="btn btn-secondary dash-refresh" onClick={() => setRetryKey((k) => k + 1)}>
          Refresh now
        </button>
        <button
          className="btn btn-secondary dash-refresh"
          onClick={() => {
            const url = `${window.location.origin}/shop/${activeBusinessId}/login`;
            navigator.clipboard?.writeText(url);
            setShopCopied(true);
            setTimeout(() => setShopCopied(false), 2000);
          }}
        >
          {shopCopied ? "Link copied" : "Copy shop link"}
        </button>
        <button className="btn btn-secondary dash-refresh" onClick={exportCsv}>
          Export sales CSV
        </button>
        <button className="btn btn-secondary dash-refresh" onClick={downloadBackup}>
          Download backup
        </button>
      </div>

      {error && (
        <div className="banner-error">
          {error}{" "}
          <button className="btn btn-secondary dash-refresh" onClick={() => setRetryKey((k) => k + 1)}>
            Try again
          </button>
        </div>
      )}
      {loading && !data && !error && <div className="loading-block">Loading dashboard...</div>}
      {data && data.lowStock && data.lowStock.count > 0 && (
        <div className="banner-error" style={{ marginBottom: 14 }}>
          <strong>Low stock:</strong> {data.lowStock.count} product(s) ka stock {data.lowStock.threshold} ya usse kam hai:{" "}
          {data.lowStock.items.map((i) => `${i.name} (${i.stock})`).join(", ")}
        </div>
      )}
      {data && data.kpis.orders === 0 && (
        <div className="dash-hint">
          No sales in the last {days} days. Log a sale, import a sales file, or run <code>npm run seed</code> in the
          backend to load demo data.
        </div>
      )}

      {data && (
        <>
          {/* Top block: hero revenue tile + 4 small stat tiles, bento-style */}
          <div className="bento animate-in">
            <GlassTile className="bento-hero" navy icon="₹" label="Revenue">
              <div className="glass-tile-hero-fill">
                <div className="stat-value" style={{ fontSize: 40 }}>
                  <AnimatedNumber value={data.kpis.revenue} format={(v) => fmtMoney(v, currency)} />
                </div>
                <div className={`stat-trend ${revDir}`} style={{ marginTop: 10 }}>
                  {revDir === "up" ? "▲" : revDir === "down" ? "▼" : "—"} {data.kpis.revenueGrowth}% vs. previous
                  period
                </div>
              </div>
            </GlassTile>

            <GlassTile className="bento-sm accent-navy" icon="◈" label="Orders">
              <div className="stat-value">
                <AnimatedNumber value={data.kpis.orders} format={(v) => Math.round(v).toLocaleString()} />
              </div>
              <div className={`stat-trend ${ordDir}`}>
                {ordDir === "up" ? "▲" : ordDir === "down" ? "▼" : "—"} {data.kpis.ordersGrowth}%
              </div>
            </GlassTile>

            <GlassTile className="bento-sm accent-amber" icon="⌗" label="Profit (est.)">
              <div className="stat-value">
                <AnimatedNumber value={data.kpis.profit} format={(v) => fmtMoney(v, currency)} />
              </div>
              <div className="stat-trend flat">vs. current catalog cost</div>
            </GlassTile>

            <GlassTile className="bento-sm accent-navy" icon="⌁" label="Avg. order value">
              <div className="stat-value">
                <AnimatedNumber value={data.kpis.averageOrderValue} format={(v) => fmtMoney(v, currency)} />
              </div>
            </GlassTile>

            <GlassTile className="bento-sm accent-emerald" icon="▦" label="Inventory value">
              <div className="stat-value" style={{ fontSize: 22 }}>
                <AnimatedNumber value={data.kpis.inventoryValue} format={(v) => fmtMoney(v, currency)} />
              </div>
              <div className="stat-trend flat">{data.productCount} products tracked</div>
            </GlassTile>
          </div>

          {/* Middle block: sales trend + category performance, side by side */}
          <div className="bento">
            <GlassTile className="bento-wide accent-navy" label="Sales trend">
              {data.salesTrend.length === 0 ? (
                <div className="empty-state" style={{ margin: "auto" }}>
                  <h3>No sales in this range</h3>
                  <p>Log a sale or run the seed script to see trends here.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.salesTrend}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4d5ec2" stopOpacity={0.55} />
                        <stop offset="100%" stopColor="#4d5ec2" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "#8991ac" }}
                      tickFormatter={(d) => d.slice(5)}
                      axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#8991ac" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(v) => fmtMoney(v, currency)}
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        borderColor: "rgba(255,255,255,0.15)",
                        background: "rgba(15,18,32,0.95)",
                        color: "#eef0f6",
                      }}
                      labelStyle={{ color: "#c7ccdc" }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#7c8ee8" fill="url(#rev)" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </GlassTile>

            <GlassTile className="bento-wide accent-emerald" label="Category performance">
              <div className="table-wrap" style={{ flex: 1 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th className="num">Units</th>
                      <th className="num">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.categoryPerformance.map((c) => (
                      <tr key={c._id}>
                        <td>{c._id || "Uncategorized"}</td>
                        <td className="num">{c.unitsSold}</td>
                        <td className="num">{fmtMoney(c.revenue, currency)}</td>
                      </tr>
                    ))}
                    {data.categoryPerformance.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--muted)" }}>
                          No category data yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </GlassTile>
          </div>

          {/* Bottom block: top / worst products, side by side */}
          <div className="bento">
            <GlassTile className="bento-wide accent-emerald" icon="↗" label="Top products">
              <div className="table-wrap" style={{ flex: 1 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="num">Units sold</th>
                      <th className="num">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map((p) => (
                      <tr key={p.name}>
                        <td>{p.name}</td>
                        <td className="num">{p.unitsSold}</td>
                        <td className="num">{fmtMoney(p.revenue, currency)}</td>
                      </tr>
                    ))}
                    {data.topProducts.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--muted)" }}>
                          No sales recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </GlassTile>

            <GlassTile className="bento-wide accent-brick" icon="▼" label="Worst performing products">
              <div className="table-wrap" style={{ flex: 1 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="num">Units sold</th>
                      <th className="num">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.worstProducts.map((p) => (
                      <tr key={p.name}>
                        <td>{p.name}</td>
                        <td className="num">{p.unitsSold}</td>
                        <td className="num">{fmtMoney(p.revenue, currency)}</td>
                      </tr>
                    ))}
                    {data.worstProducts.length === 0 && (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--muted)" }}>
                          No sales recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </GlassTile>
          </div>
        </>
      )}
    </Layout>
  );
}
