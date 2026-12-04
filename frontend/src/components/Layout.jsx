import { useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout({ title, children }) {
  const location = useLocation();
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-col">
        <Topbar title={title} />
        <main className="content page-enter" key={location.pathname}>{children}</main>
      </div>
    </div>
  );
}
