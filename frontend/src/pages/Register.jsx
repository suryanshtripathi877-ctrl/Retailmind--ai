import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthSplit from "../components/AuthSplit";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate("/onboarding");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't create your account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplit
      eyebrow="Get started"
      title="Create your account"
      subtitle="Set up your workspace in a few minutes. You can add stores and team members later."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {error && <div className="auth-error">{error}</div>}

      <form onSubmit={submit} className="auth-form">
        <div className="auth-field">
          <label>Full name</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Asha Verma"
          />
        </div>
        <div className="auth-field">
          <label>Email address</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@company.com"
          />
        </div>
        <div className="auth-field">
          <label>Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 8 characters"
          />
        </div>
        <button className="auth-submit" disabled={busy} type="submit">
          {busy ? "Creating account..." : <>Create account <span aria-hidden>→</span></>}
        </button>
      </form>
    </AuthSplit>
  );
}
