import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import customerApi from "../api/customerApi";

export default function CustomerLogin() {
  const { businessId } = useParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "login" ? "/customer/login" : "/customer/register";
      const body = mode === "login" ? { email: form.email, password: form.password } : form;
      const { data } = await customerApi.post(path, body);
      localStorage.setItem("rm_customer_token", data.token);
      navigate(`/shop/${businessId}`);
    } catch (err) {
      setError(err.response?.data?.message || "Kuch galat ho gaya. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shop-auth">
      <div className="panel">
        <div className="panel-body">
          <h1 className="page-title" style={{ fontSize: 22 }}>
            {mode === "login" ? "Customer login" : "Create customer account"}
          </h1>
          <p className="page-sub" style={{ marginBottom: 16 }}>
            Products dekhne aur shop assistant se poochhne ke liye login karein.
          </p>

          {error && <div className="banner-error">{error}</div>}

          <form onSubmit={submit}>
            {mode === "register" && (
              <div className="field">
                <label>Name</label>
                <input value={form.name} onChange={set("name")} required />
              </div>
            )}
            <div className="field">
              <label>Email</label>
              <input type="email" value={form.email} onChange={set("email")} required />
            </div>
            <div className="field">
              <label>Password</label>
              <input type="password" value={form.password} onChange={set("password")} required minLength={6} />
              {mode === "register" && <div className="field-hint">Kam se kam 6 characters</div>}
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
            </button>
          </form>

          <p className="field-hint" style={{ marginTop: 14, textAlign: "center" }}>
            {mode === "login" ? "Naye ho?" : "Account hai?"}{" "}
            <button
              type="button"
              className="shop-link"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Account banayein" : "Login karein"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
