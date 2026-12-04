import { useEffect, useState } from "react";

const FEATURES = [
  { icon: "◆", title: "Live Dashboard", desc: "Revenue, profit, orders and trends, updated from your real sales." },
  { icon: "▤", title: "Products & Sales", desc: "Manage your catalog, log sales, track inventory movements." },
  { icon: "↓", title: "CSV/Excel Import", desc: "Bring in existing data with automatic column mapping." },
  { icon: "⌂", title: "Multi-store & Team", desc: "Run several stores and manage who has access to what." },
  { icon: "⌁", title: "Demand Forecasting", desc: "See tomorrow's, next-week's and next-month's expected demand." },
  { icon: "▲", title: "Anomaly Detection", desc: "Catch unusual transactions and inventory discrepancies early." },
  { icon: "◎", title: "Business Diagnosis", desc: "Understand *why* revenue moved, not just that it did." },
  { icon: "◐", title: "AI Copilot", desc: "Ask questions in plain language and get answers from your data." },
];

const STORAGE_KEY = "rm_welcome_seen";

export default function WelcomeIntro() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="welcome-backdrop" onClick={dismiss}>
      <div className="welcome-card" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-eyebrow">Welcome to</div>
        <div className="welcome-title">RetailMind AI</div>
        <p className="welcome-sub">
          Your retail operations command center — track sales and inventory in real time, and get
          AI-powered forecasting, anomaly detection, and recommendations built from your own data.
        </p>

        <div className="welcome-feature-grid">
          {FEATURES.map((f) => (
            <div className="welcome-feature" key={f.title}>
              <div className="welcome-feature-icon">{f.icon}</div>
              <h4>{f.title}</h4>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="welcome-actions">
          <button className="welcome-skip-btn" onClick={dismiss}>
            Skip
          </button>
          <button className="welcome-explore-btn" onClick={dismiss}>
            Explore Dashboard →
          </button>
        </div>
      </div>
    </div>
  );
}
