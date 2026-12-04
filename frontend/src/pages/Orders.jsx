import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

const TABS = ["new", "packed", "delivered", "cancelled", "all"];

export default function Orders() {
  const [tab, setTab] = useState("new");
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  const load = () =>
    api
      .get(`/orders${tab === "all" ? "" : `?status=${tab}`}`)
      .then(({ data }) => setOrders(data.orders))
      .catch((err) => setError(err.response?.data?.message || "Orders load nahi ho paaye."));

  useEffect(() => {
    setError("");
    load();
  }, [tab]);

  const move = async (id, status) => {
    try {
      await api.patch(`/orders/${id}/status`, { status });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Status update nahi ho paaya.");
    }
  };

  return (
    <Layout title="Orders">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer orders</h1>
          <p className="page-sub">
            Packed karein, phir delivered mark karein. Delivered hone par ye sales mein apne aap count hota hai.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <button key={t} className={`btn ${tab === t ? "btn-primary" : "btn-secondary"}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-body">
          {orders.length === 0 ? (
            <p className="field-hint">Is status mein koi order nahi hai.</p>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="shop-card" style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong>{o.orderNumber}</strong>
                  <span className={`pill ${o.status === "delivered" ? "pill-emerald" : o.status === "cancelled" ? "pill-brick" : "pill-amber"}`}>
                    {o.status}
                  </span>
                </div>
                <div className="field-hint">
                  {o.customerName} · {o.phone} · {o.fulfillment === "delivery" ? `Delivery: ${o.address}` : "Store pickup"}
                </div>
                <div className="field-hint">{new Date(o.createdAt).toLocaleString()}</div>
                <ul style={{ margin: "8px 0", paddingLeft: 18 }}>
                  {o.items.map((i, idx) => (
                    <li key={idx}>{i.name} × {i.quantity} = ₹{i.lineTotal}</li>
                  ))}
                </ul>
                <strong>Total ₹{o.total}</strong>
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  {o.status === "new" && (
                    <button className="btn btn-primary" onClick={() => move(o.id, "packed")}>Mark packed</button>
                  )}
                  {o.status === "packed" && (
                    <button className="btn btn-primary" onClick={() => move(o.id, "delivered")}>Mark delivered</button>
                  )}
                  {(o.status === "new" || o.status === "packed") && (
                    <button className="btn btn-danger" onClick={() => move(o.id, "cancelled")}>Cancel (stock wapas)</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
