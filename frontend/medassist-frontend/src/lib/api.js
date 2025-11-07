import axios from 'axios';
const BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: BASE, timeout: 20000 });
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('medassist_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
export default api;
