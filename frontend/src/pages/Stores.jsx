import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Stores() {
  const { activeBusiness } = useAuth();
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // null | 'create' | store being edited
  const [form, setForm] = useState({ name: "", location: "" });
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get("/stores")
      .then(({ data }) => setStores(data.stores))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load stores."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const openCreate = () => {
    setForm({ name: "", location: "" });
    setModal("create");
  };
  const openEdit = (s) => {
    setForm({ name: s.name, location: s.location });
    setModal(s);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (modal === "create") {
        await api.post("/stores", form);
      } else {
        await api.put(`/stores/${modal._id}`, form);
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save the store.");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (s) => {
    await api.put(`/stores/${s._id}`, { isActive: !s.isActive });
    load();
  };

  const remove = async (id) => {
    if (!confirm("Delete this store? Products assigned to it must be reassigned first.")) return;
    try {
      await api.delete(`/stores/${id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't delete the store.");
    }
  };

  return (
    <Layout title="Stores">
      <div className="page-header">
        <div>
          <h1 className="page-title">Stores</h1>
          <p className="page-sub">
            {activeBusiness?.name} has {activeBusiness?.numberOfStores || 1} store(s) on record. Manage each
            physical location here and assign products to them from the Products page.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add store
        </button>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Store</th>
                <th>Location</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={4} style={{ color: "var(--muted)" }}>
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && stores.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ color: "var(--muted)" }}>
                    No stores yet. If this business only has one location, you can skip this — products
                    without a store are treated as shared across the business.
                  </td>
                </tr>
              )}
              {stores.map((s) => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td>{s.location || "—"}</td>
                  <td>
                    <span className={"pill " + (s.isActive ? "pill-emerald" : "pill-amber")}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <button className="link-btn" onClick={() => openEdit(s)}>
                      Edit
                    </button>{"  "}
                    <button className="link-btn" onClick={() => toggleActive(s)}>
                      {s.isActive ? "Deactivate" : "Activate"}
                    </button>{"  "}
                    <button className="link-btn" style={{ color: "var(--brick)" }} onClick={() => remove(s._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{modal === "create" ? "Add store" : "Edit store"}</h3>
            <form onSubmit={save}>
              <div className="field">
                <label>Store name</label>
                <input
                  required
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Downtown Branch"
                />
              </div>
              <div className="field">
                <label>Location</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Address or area"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Saving..." : "Save store"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
