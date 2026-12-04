import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const LINKS = [
  { to: "/dashboard", label: "Overview", group: "Workspace" },
  { to: "/products", label: "Products", group: "Workspace" },
  { to: "/sales", label: "Sales", group: "Workspace" },
  { to: "/inventory", label: "Inventory", group: "Workspace" },
  { to: "/orders", label: "Orders", group: "Workspace" },
  { to: "/reviews", label: "Reviews", group: "Workspace" },
  { to: "/import", label: "Import data", group: "Workspace" },
  { to: "/stores", label: "Stores", group: "Manage" },
  { to: "/team", label: "Team", group: "Manage" },
  { to: "/integrations", label: "Integrations", group: "Manage" },
  { to: "/ai/forecast", label: "Forecast", group: "Intelligence" },
  { to: "/ai/inventory-intelligence", label: "Inventory insights", group: "Intelligence" },
  { to: "/ai/anomalies", label: "Anomalies", group: "Intelligence" },
  { to: "/ai/diagnosis", label: "Diagnosis", group: "Intelligence" },
  { to: "/ai/growth-advisor", label: "Growth advisor", group: "Intelligence" },
  { to: "/ai/copilot", label: "Copilot", group: "Intelligence" },
  { to: "/reports", label: "Reports", group: "Manage" },
  { to: "/reorder", label: "Reorder", group: "Manage" },
  { to: "/account", label: "Account", group: "Manage" },
];

export default function Sidebar() {
  const { logout, user } = useAuth();
  return (
    <header className="sidebar top-navigation">
      <NavLink to="/dashboard" className="sidebar-brand" aria-label="RetailMind AI home">
        <span className="brand-mark">R</span>
        <span className="brand-copy">
          <span className="sidebar-brand-mark">RetailMind <b>AI</b></span>
          <span className="sidebar-brand-sub">RETAIL INTELLIGENCE</span>
        </span>
      </NavLink>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === "/dashboard"}
            className={({ isActive }) => "sidebar-link" + (isActive ? " active" : "")}>
            {link.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span className="nav-user" title={user?.name || "Account"}>{user?.name || "Account"}</span>
        <button className="link-btn nav-signout" onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
