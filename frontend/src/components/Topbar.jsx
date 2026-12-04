import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Every page passes its title in via <Layout title="..."> - map it to an
// icon so every page gets a consistent, styled badge next to its title
// without each page needing to know or render an icon itself.
const TITLE_ICONS = {
  Dashboard: "◆",
  Products: "▤",
  Sales: "$",
  Inventory: "▦",
  "Import Data": "↓",
  Stores: "⌂",
  Team: "◈",
  Reports: "▥",
  "Demand Forecasting": "⌁",
  "Inventory Intelligence": "⌗",
  "Loss & Anomaly Detection": "▲",
  "Business Diagnosis": "◎",
  "Growth Advisor": "↗",
  "AI Copilot": "◐",
};

export default function Topbar({ title }) {
  const { businesses, activeBusinessId, setActiveBusiness, activeBusiness } = useAuth();
  const navigate = useNavigate();
  const icon = TITLE_ICONS[title];

  return (
    <header className="topbar">
      <div className="topbar-title">
        {icon && <span className="topbar-icon-badge">{icon}</span>}
        {title}
      </div>
      <div className="business-switcher">
        {businesses.length > 0 ? (
          <>
            <select
              value={activeBusinessId || ""}
              onChange={(e) => {
                setActiveBusiness(e.target.value);
                navigate(0);
              }}
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            {activeBusiness && <span className="pill pill-navy">{activeBusiness.role}</span>}
          </>
        ) : (
          <button className="btn btn-primary" onClick={() => navigate("/onboarding")}>
            + Create a business
          </button>
        )}
        <button className="btn btn-secondary" onClick={() => navigate("/onboarding")}>
          + New business
        </button>
      </div>
    </header>
  );
}
