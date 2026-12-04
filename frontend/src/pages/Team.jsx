import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const ROLES = ["owner", "manager", "staff"];

export default function Team() {
  const { activeBusiness } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: "", role: "staff" });
  const [busy, setBusy] = useState(false);

  const canManage = activeBusiness?.role === "owner" || activeBusiness?.role === "manager";
  const isOwner = activeBusiness?.role === "owner";

  const load = () => {
    setLoading(true);
    api
      .get("/business/members")
      .then(({ data }) => setMembers(data.members))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load team members."))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/business/members", inviteForm);
      setInviteOpen(false);
      setInviteForm({ email: "", role: "staff" });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't add that member.");
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (membershipId, role) => {
    setError("");
    try {
      await api.put(`/business/members/${membershipId}`, { role });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't change that member's role.");
    }
  };

  const remove = async (membershipId) => {
    if (!confirm("Remove this member from the business?")) return;
    setError("");
    try {
      await api.delete(`/business/members/${membershipId}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't remove that member.");
    }
  };

  return (
    <Layout title="Team">
      <div className="page-header">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-sub">
            Members of {activeBusiness?.name}. Owners see full data; staff access can be limited by role.
          </p>
        </div>
        {canManage && (
          <button className="btn btn-primary" onClick={() => setInviteOpen(true)}>
            + Add member
          </button>
        )}
      </div>

      {error && <div className="banner-error">{error}</div>}
      {!canManage && (
        <div className="banner-error" style={{ background: "var(--navy-soft)", color: "var(--navy)" }}>
          You're signed in as staff — ask an owner or manager to add or manage team members.
        </div>
      )}

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                {canManage && <th></th>}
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
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.user.name}</td>
                  <td>{m.user.email}</td>
                  <td>
                    {isOwner ? (
                      <select value={m.role} onChange={(e) => changeRole(m.id, e.target.value)}>
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="pill pill-navy">{m.role}</span>
                    )}
                  </td>
                  {canManage && (
                    <td>
                      <button className="link-btn" style={{ color: "var(--brick)" }} onClick={() => remove(m.id)}>
                        Remove
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {inviteOpen && (
        <div className="modal-backdrop" onClick={() => setInviteOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Add team member</h3>
            <p className="field-hint" style={{ marginBottom: 14 }}>
              They need a RetailMind AI account already — ask them to register first if they haven't.
            </p>
            <form onSubmit={invite}>
              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  required
                  autoFocus
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  placeholder="teammate@business.com"
                />
              </div>
              <div className="field">
                <label>Role</label>
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                >
                  <option value="manager">Manager</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Adding..." : "Add member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
