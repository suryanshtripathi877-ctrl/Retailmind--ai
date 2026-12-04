import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("rm_token");
  const businessId = localStorage.getItem("rm_active_business");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (businessId) config.headers["X-Business-Id"] = businessId;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("rm_token");
    }
    return Promise.reject(err);
  }
);

export default api;
