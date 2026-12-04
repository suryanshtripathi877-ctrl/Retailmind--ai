import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Layout from "../components/Layout";
import TableSkeleton from "../components/TableSkeleton";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Sales() {
  const { activeBusiness } = useAuth();
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    product: "",
    quantity: 1,
    price: "",
    discount: 0,
    customer: "",
    employee: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/sales"), api.get("/products")])
      .then(([s, p]) => {
        setSales(s.data.sales);
        setProducts(p.data.products);
      })
      .catch((err) => setError(err.response?.data?.message || "Couldn't load sales."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const openModal = () => {
    setForm({ product: products[0]?._id || "", quantity: 1, price: "", discount: 0, customer: "", employee: "" });
    setModalOpen(true);
  };

  const onProductChange = (id) => {
    const p = products.find((pr) => pr._id === id);
    setForm({ ...form, product: id, price: p ? p.price : "" });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/sales", {
        ...form,
        quantity: Number(form.quantity),
        price: Number(form.price),
        discount: Number(form.discount) || 0,
      });
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't log the sale.");
    } finally {
      setBusy(false);
    }
  };

  const currency = activeBusiness?.currency || "INR";
  const fmt = (v) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(v || 0);

  return (
    <Layout title="Sales">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales</h1>
          <p className="page-sub">Recent transactions for {activeBusiness?.name}.</p>
        </div>
        <button className="btn btn-primary" onClick={openModal} disabled={products.length === 0}>
          + Log a sale
        </button>
      </div>

      {products.length === 0 && !loading && (
        <div className="banner-error" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
          Add at least one product before logging sales.
        </div>
      )}
      {error && <div className="banner-error">{error}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th className="num">Qty</th>
                <th className="num">Price</th>
                <th className="num">Discount</th>
                <th className="num">Total</th>
                <th>Customer</th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton rows={5} cols={7} />}
              {!loading && sales.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ color: "var(--muted)" }}>
                    No sales logged yet.
                  </td>
                </tr>
              )}
              {sales.map((s) => (
                <tr key={s._id}>
                  <td>{new Date(s.date).toLocaleDateString()}</td>
                  <td>{s.product?.name || "â€”"}</td>
                  <td className="num">{s.quantity}</td>
                  <td className="num">{fmt(s.price)}</td>
                  <td className="num">{fmt(s.discount)}</td>
                  <td className="num">{fmt(s.quantity * s.price - (s.discount || 0))}</td>
                  <td>{s.customer || "â€”"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && createPortal(
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Log a sale</h3>
            <form onSubmit={submit}>
              <div className="field">
                <label>Product</label>
                <select value={form.product} onChange={(e) => onProductChange(e.target.value)} required>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (stock: {p.stock})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Quantity</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Price (per unit)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Discount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.discount}
                    onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Customer (optional)</label>
                  <input value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Employee (optional)</label>
                <input value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Log sale"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </Layout>
  );
}
