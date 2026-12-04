import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Inventory() {
  const { activeBusiness } = useAuth();
  const [logs, setLogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ product: "", openingStock: 0, purchases: 0, sales: 0 });

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/inventory"), api.get("/products")])
      .then(([l, p]) => {
        setLogs(l.data.logs);
        setProducts(p.data.products);
      })
      .catch((err) => setError(err.response?.data?.message || "Couldn't load inventory logs."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const openModal = () => {
    const first = products[0];
    setForm({ product: first?._id || "", openingStock: first?.stock || 0, purchases: 0, sales: 0 });
    setModalOpen(true);
  };

  const onProductChange = (id) => {
    const p = products.find((pr) => pr._id === id);
    setForm({ ...form, product: id, openingStock: p ? p.stock : 0 });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/inventory", {
        ...form,
        openingStock: Number(form.openingStock),
        purchases: Number(form.purchases),
        sales: Number(form.sales),
      });
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save the log.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Inventory">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory logs</h1>
          <p className="page-sub">
            Opening stock, purchases, sales and closing stock for {activeBusiness?.name}.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openModal} disabled={products.length === 0}>
          + Log inventory movement
        </button>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th className="num">Opening</th>
                <th className="num">Purchases</th>
                <th className="num">Sales</th>
                <th className="num">Closing</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} style={{ color: "var(--muted)" }}>
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ color: "var(--muted)" }}>
                    No inventory movements logged yet.
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l._id}>
                  <td>{new Date(l.date).toLocaleDateString()}</td>
                  <td>{l.product?.name || "—"}</td>
                  <td className="num">{l.openingStock}</td>
                  <td className="num">{l.purchases}</td>
                  <td className="num">{l.sales}</td>
                  <td className="num">{l.closingStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Log inventory movement</h3>
            <form onSubmit={submit}>
              <div className="field">
                <label>Product</label>
                <select value={form.product} onChange={(e) => onProductChange(e.target.value)} required>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Opening stock</label>
                <input
                  type="number"
                  value={form.openingStock}
                  onChange={(e) => setForm({ ...form, openingStock: e.target.value })}
                />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Purchases</label>
                  <input
                    type="number"
                    value={form.purchases}
                    onChange={(e) => setForm({ ...form, purchases: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Sales</label>
                  <input
                    type="number"
                    value={form.sales}
                    onChange={(e) => setForm({ ...form, sales: e.target.value })}
                  />
                </div>
              </div>
              <p className="field-hint">
                Closing stock is calculated automatically: opening + purchases − sales.
              </p>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save log"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
