import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="loading-block">Loading RetailMind AI...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export function RequireBusiness({ children }) {
  const { businesses, loading, activeBusinessId } = useAuth();
  if (loading) return <div className="loading-block">Loading...</div>;
  if (businesses.length === 0 || !activeBusinessId) {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}
