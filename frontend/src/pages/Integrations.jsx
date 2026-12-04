import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

const SALES_URL = `${window.location.origin}/api/webhooks/sales`;

export default function Integrations() {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState("");
  const [created, setCreated] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shop, setShop] = useState(null);
  const [shopNote, setShopNote] = useState("");

  useEffect(() => {
    api.get("/integrations/shop").then(({ data }) => setShop(data)).catch(() => {});
  }, []);

  const shopUrl = shop ? `${window.location.origin}${shop.shopPath}` : "";
  const copyShop = () => {
    navigator.clipboard?.writeText(shopUrl);
    setShopNote("Link copied");
    setTimeout(() => setShopNote(""), 2000);
  };
  const toggleChat = async () => {
    try {
      const { data } = await api.patch("/integrations/shop", { chatEnabled: !shop.chatEnabled });
      setShop({ ...shop, chatEnabled: data.chatEnabled });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't update setting.");
    }
  };

  const load = () =>
    api.get("/integrations/keys").then(({ data }) => setKeys(data.keys)).catch((err) =>
      setError(err.response?.data?.message || "Couldn't load integrations.")
    );

  useEffect(() => {
    load();
  }, []);

  const createKey = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/integrations/keys", { name });
      setCreated(data);
      setName("");
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't create key.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id) => {
    if (!window.confirm("Revoke this key? Any system using it will stop working.")) return;
    try {
      await api.delete(`/integrations/keys/${id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't revoke key.");
    }
  };

  return (
    <Layout title="Integrations">
      <div className="page-header">
        <div>
          <h1 className="page-title">Integrations</h1>
          <p className="page-sub">
            Connect a POS, e-commerce site, or script. Each sale it sends appears on your dashboard
            instantly.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      {created && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-body">
            <span className="pill pill-emerald">Key created: {created.name}</span>
            <p style={{ marginTop: 10 }}>{created.note}</p>
            <code className="dash-key">{created.key}</code>
            <div style={{ marginTop: 10 }}>
              <button className="btn btn-secondary" onClick={() => setCreated(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h3>Customer shop</h3>
        </div>
        <div className="panel-body">
          {shop ? (
            <>
              <p className="field-hint">
                Customers is link se login karke products, prices, ratings aur store addresses dekh sakte hain.
              </p>
              <code className="dash-key">{shopUrl}</code>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
                <button className="btn btn-secondary" onClick={copyShop}>Copy link</button>
                <button className="btn btn-secondary" onClick={toggleChat}>
                  {shop.chatEnabled ? "Turn assistant OFF" : "Turn assistant ON"}
                </button>
                <span className={`pill ${shop.chatEnabled ? "pill-emerald" : "pill-amber"}`}>
                  Assistant {shop.chatEnabled ? "on" : "off"}
                </span>
                {shopNote && <span className="field-hint">{shopNote}</span>}
              </div>
            </>
          ) : (
            <p className="field-hint">Loading...</p>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h3>Create API key</h3>
        </div>
        <div className="panel-body">
          <div className="field" style={{ maxWidth: 360 }}>
            <label>Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. POS Counter 1"
            />
          </div>
          <button className="btn btn-primary" onClick={createKey} disabled={busy || !name.trim()}>
            {busy ? "Creating..." : "Create key"}
          </button>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <h3>Active keys</h3>
        </div>
        <div className="panel-body">
          {keys.length === 0 ? (
            <p className="field-hint">No keys yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Key prefix</th>
                    <th>Last used</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {keys.map((k) => (
                    <tr key={k._id}>
                      <td>{k.name}</td>
                      <td>
                        <code>{k.prefix}…</code>
                      </td>
                      <td>{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : "Never"}</td>
                      <td>
                        <button className="btn btn-danger" onClick={() => revoke(k._id)}>
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3>How to send sales</h3>
        </div>
        <div className="panel-body">
          <p className="field-hint">POST to this address with your key in the X-API-Key header:</p>
          <code className="dash-key">{SALES_URL}</code>
          <p className="field-hint" style={{ marginTop: 12 }}>
            Body (JSON). Use <code>sku</code> or <code>product</code> to identify the item:
          </p>
          <pre className="dash-key">{`{
  "sku": "MILK-1L",
  "quantity": 2,
  "customer": "Walk-in",
  "employee": "Ravi"
}`}</pre>
          <p className="field-hint">
            To send several at once, use <code>{`{ "sales": [ ... ] }`}</code> with up to 500 items.
            Price defaults to the product's catalog price.
          </p>
        </div>
      </div>
    </Layout>
  );
}
