import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const TYPES = [
  "Supermarket",
  "Grocery",
  "Clothing",
  "Electronics",
  "Pharmacy",
  "Cosmetics",
  "Furniture",
  "General Retail",
];

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];

const STEPS = ["Name", "Type", "Location", "Stores & Currency", "Review"];

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: "",
    type: "",
    location: "",
    numberOfStores: 1,
    currency: "INR",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { setActiveBusiness, refreshBusinesses } = useAuth();
  const navigate = useNavigate();

  const next = () => {
    setError("");
    if (step === 0 && !form.name.trim()) return setError("Give your business a name to continue.");
    if (step === 1 && !form.type) return setError("Pick a business type to continue.");
    if (step === 2 && !form.location.trim()) return setError("Add a location to continue.");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/business", form);
      await refreshBusinesses();
      setActiveBusiness(data.business._id);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't create the business.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="centered-screen">
      <div className="auth-card" style={{ maxWidth: 520 }}>
        <div className="auth-mark">Set up your business</div>
        <div className="auth-sub">A few details and your workspace is ready.</div>

        <div className="stepper">
          {STEPS.map((label, i) => (
            <div key={label} style={{ display: "flex", alignItems: "center" }}>
              <div className={`stepper-step ${i < step ? "done" : i === step ? "active" : ""}`}>
                <div className="stepper-dot">{i < step ? "✓" : i + 1}</div>
                {label}
              </div>
              {i < STEPS.length - 1 && <div className="stepper-line" />}
            </div>
          ))}
        </div>

        {error && <div className="banner-error">{error}</div>}

        {step === 0 && (
          <div className="field">
            <label>Business name</label>
            <input
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Verma General Store"
            />
          </div>
        )}

        {step === 1 && (
          <div className="field">
            <label>Business type</label>
            <div className="type-grid">
              {TYPES.map((t) => (
                <button
                  type="button"
                  key={t}
                  className={"type-card" + (form.type === t ? " selected" : "")}
                  onClick={() => setForm({ ...form, type: t })}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="field">
            <label>Location</label>
            <input
              autoFocus
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="City, State"
            />
          </div>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label>Number of stores</label>
              <input
                type="number"
                min={1}
                value={form.numberOfStores}
                onChange={(e) => setForm({ ...form, numberOfStores: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {step === 4 && (
          <div style={{ fontSize: 13.5, lineHeight: 1.9 }}>
            <div>
              <strong>Name:</strong> {form.name}
            </div>
            <div>
              <strong>Type:</strong> {form.type}
            </div>
            <div>
              <strong>Location:</strong> {form.location}
            </div>
            <div>
              <strong>Stores:</strong> {form.numberOfStores}
            </div>
            <div>
              <strong>Currency:</strong> {form.currency}
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
          {step > 0 && (
            <button className="btn btn-secondary" onClick={back} disabled={busy}>
              Back
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button className="btn btn-primary" onClick={next}>
              Continue
            </button>
          ) : (
            <button className="btn btn-primary" onClick={submit} disabled={busy}>
              {busy ? "Creating workspace..." : "Finish setup"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
