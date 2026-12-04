import axios from "axios";

// Separate from the owner client: uses the customer token only, never the owner's.
const customerApi = axios.create({ baseURL: "/api" });

customerApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("rm_customer_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default customerApi;
