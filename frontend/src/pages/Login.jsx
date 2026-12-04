import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthSplit from "../components/AuthSplit";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await login(form.email, form.password);
      navigate(data.businesses.length ? "/dashboard" : "/onboarding");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't sign in. Check your details.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplit
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      subtitle="Enter your details to continue to RetailMind AI."
      footer={
        <>
          New to RetailMind? <Link to="/register">Create an account</Link>
        </>
      }
    >
      {error && <div className="auth-error">{error}</div>}

      <form onSubmit={submit} className="auth-form">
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
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Enter your password"
          />
        </div>
        <button className="auth-submit" disabled={busy} type="submit">
          {busy ? "Signing in..." : <>Sign in <span aria-hidden>→</span></>}
        </button>
      </form>

      <div className="auth-hint">Demo: demo@retailmind.ai / demo12345</div>
    </AuthSplit>
  );
}
