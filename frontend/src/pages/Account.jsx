import { useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Account() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    setError("");
    if (form.newPassword !== form.confirm) {
      setError("Naya password dono jagah same hona chahiye.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.patch("/auth/password", {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setMsg(data.message);
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setError(err.response?.data?.message || "Password change nahi hua.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Account">
      <div className="page-header">
        <div>
          <h1 className="page-title">Account</h1>
          <p className="page-sub">Apna password badlein. Pehle current password dena zaroori hai.</p>
        </div>
      </div>
      <div className="panel" style={{ maxWidth: 460 }}>
        <div className="panel-body">
          {msg && <div className="pill pill-emerald" style={{ marginBottom: 12 }}>{msg}</div>}
          {error && <div className="banner-error">{error}</div>}
          <form onSubmit={submit}>
            <div className="field">
              <label>Current password</label>
              <input type="password" value={form.currentPassword} onChange={set("currentPassword")} required />
            </div>
            <div className="field">
              <label>Naya password (kam se kam 8 characters)</label>
              <input type="password" value={form.newPassword} onChange={set("newPassword")} required minLength={8} />
            </div>
            <div className="field">
              <label>Naya password dobara</label>
              <input type="password" value={form.confirm} onChange={set("confirm")} required minLength={8} />
            </div>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "Saving..." : "Change password"}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
