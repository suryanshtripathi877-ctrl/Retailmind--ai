import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [activeBusinessId, setActiveBusinessId] = useState(
    localStorage.getItem("rm_active_business") || null
  );
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = localStorage.getItem("rm_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
      setBusinesses(data.businesses);
      // Keep the saved business only if the user is still a member of it.
      const stored = localStorage.getItem("rm_active_business");
      const stillMember = data.businesses.some((b) => String(b.id) === String(stored));
      if (!stillMember) {
        setActiveBusiness(data.businesses[0]?.id || null);
      }
    } catch (err) {
      // Only a rejected token means the session is over. A network error or a
      // restarting server should not log the user out.
      if (err.response?.status === 401) {
        localStorage.removeItem("rm_token");
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const setActiveBusiness = (id) => {
    setActiveBusinessId(id);
    if (id) localStorage.setItem("rm_active_business", id);
    else localStorage.removeItem("rm_active_business");
  };

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("rm_token", data.token);
    setUser(data.user);
    setBusinesses(data.businesses);
    if (data.businesses.length) setActiveBusiness(data.businesses[0].id);
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    localStorage.setItem("rm_token", data.token);
    setUser(data.user);
    setBusinesses([]);
    return data;
  };

  const refreshBusinesses = async () => {
    const { data } = await api.get("/business");
    setBusinesses(data.businesses.map((b) => ({ ...b, id: b.id || b._id })));
    return data.businesses;
  };

  const logout = () => {
    localStorage.removeItem("rm_token");
    localStorage.removeItem("rm_active_business");
    sessionStorage.removeItem("rm_welcome_seen");
    setUser(null);
    setBusinesses([]);
    setActiveBusiness(null);
  };

  const activeBusiness = businesses.find(
    (b) => String(b.id) === String(activeBusinessId)
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        businesses,
        activeBusinessId,
        activeBusiness,
        setActiveBusiness,
        refreshBusinesses,
        loading,
        login,
        register,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
