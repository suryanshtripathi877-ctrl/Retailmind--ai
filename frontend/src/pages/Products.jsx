import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Layout from "../components/Layout";
import TableSkeleton from "../components/TableSkeleton";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const emptyForm = { name: "", category: "", price: "", cost: "", stock: "", supplier: "", sku: "", store: "", rating: "" };

export default function Products() {
  const { activeBusiness } = useAuth();
  const [products, setProducts] = useState([]);
  const [stores, setStores] = useState([]);
  const [search, setSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // null | 'create' | product being edited
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    const params = {};
    if (search) params.search = search;
    if (storeFilter) params.store = storeFilter;
    api
      .get("/products", { params })
      .then(({ data }) => setProducts(data.products))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load products."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api.get("/stores").then(({ data }) => setStores(data.stores));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, storeFilter]);

  const openCreate = () => {
    setForm(emptyForm);
    setModal("create");
  };
  const openEdit = (p) => {
    setForm({
      name: p.name,
      category: p.category,
      price: p.price,
      cost: p.cost,
      stock: p.stock,
      supplier: p.supplier,
      sku: p.sku,
      store: p.store?._id || "",
      rating: p.rating ?? "",
    });
    setModal(p);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const payload = {
      ...form,
      price: Number(form.price),
      cost: Number(form.cost) || 0,
      stock: Number(form.stock) || 0,
      store: form.store || null,
      rating: form.rating === "" ? null : Number(form.rating),
    };
    try {
      if (modal === "create") {
        await api.post("/products", payload);
      } else {
        await api.put(`/products/${modal._id}`, payload);
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save the product.");
    } finally {
      setBusy(false);
    }
  };

  const pickPhoto = (id) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        alert("Photo 2 MB se chhoti honi chahiye.");
        return;
      }
      const fd = new FormData();
      fd.append("photo", file);
      try {
        await api.post(`/products/${id}/photo`, fd);
        load();
      } catch (err) {
        alert(err.response?.data?.message || "Photo upload nahi hua.");
      }
    };
    input.click();
  };

  const remove = async (id) => {
    if (!confirm("Delete this product? This can't be undone.")) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const currency = activeBusiness?.currency || "INR";
  const fmt = (v) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(v || 0);

  return (
    <Layout title="Products">
      <div className="page-header">
        <div>
          <h1 className="page-title">Products</h1>
          <p className="page-sub">Manage the product catalog for {activeBusiness?.name}.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add product
        </button>
      </div>

      <div className="toolbar">
        <input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
        {stores.length > 0 && (
          <select value={storeFilter} onChange={(e) => setStoreFilter(e.target.value)}>
            <option value="">All stores</option>
            {stores.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Store</th>
                <th>Supplier</th>
                <th className="num">Price</th>
                <th className="num">Cost</th>
                <th className="num">Stock</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableSkeleton rows={5} cols={7} />}
              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ color: "var(--muted)" }}>
                    No products yet. Add one, or import a CSV/Excel file from the Import Data page.
                  </td>
                </tr>
              )}
              {products.map((p) => (
                <tr key={p._id}>
                  <td style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {p.photoUrl && (
                      <img src={p.photoUrl} alt="" style={{ width: 34, height: 34, objectFit: "cover", borderRadius: 6 }} />
                    )}
                    {p.name}
                  </td>
                  <td>{p.category}</td>
                  <td>{p.store?.name || <span style={{ color: "var(--muted)" }}>Shared</span>}</td>
                  <td>{p.supplier || "—"}</td>
                  <td className="num">{fmt(p.price)}</td>
                  <td className="num">{fmt(p.cost)}</td>
                  <td className="num">
                    {p.stock}
                    {p.stock < 10 && <span className="pill pill-amber" style={{ marginLeft: 6 }}>Low</span>}
                  </td>
                  <td>
                    <button className="link-btn" onClick={() => openEdit(p)}>
                      Edit
                    </button>
                    <button className="link-btn" onClick={() => pickPhoto(p._id)}>
                      {p.photoUrl ? "Change photo" : "Add photo"}
                    </button>
                    {"  "}
                    <button className="link-btn" style={{ color: "var(--brick)" }} onClick={() => remove(p._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && createPortal(
        <div
          onClick={() => setModal(null)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(13,12,34,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#ffffff", color: "#0d0c22", borderRadius: 16, padding: 26, width: "100%", maxWidth: 480, maxHeight: "90vh", overflowY: "auto", border: "1px solid #e7e7e9", boxShadow: "0 24px 60px -18px rgba(13,12,34,0.35)" }}
          >
            <h3>{modal === "create" ? "Add product" : "Edit product"}</h3>
            <form onSubmit={save}>
              <div className="field">
                <label>Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label>Category</label>
                <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Price</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Cost</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.cost}
                    onChange={(e) => setForm({ ...form, cost: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Stock</label>
                  <input
                    type="number"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>SKU</label>
                  <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Supplier</label>
                <input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
              </div>
              <div className="field">
                <label>Customer rating (0 to 5, optional)</label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: e.target.value })}
                />
                <div className="field-hint">Shown to customers on the shop page.</div>
              </div>
              {stores.length > 0 && (
                <div className="field">
                  <label>Store</label>
                  <select value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })}>
                    <option value="">Shared across business (no specific store)</option>
                    {stores.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save product"}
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
