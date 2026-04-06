// src/services/api.js
import axios from 'axios';

const api = axios.create({
  baseURL: '/api',                    // thanks to proxy → goes to http://localhost:5000/api
  withCredentials: true,              // important for sessions & cookies
  headers: {
    'Content-Type': 'application/json',
  },
});

// Optional: response interceptor (handle 401 → redirect to login)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Redirect to admin login or show message
      window.location.href = '/admin/login';
    }
    return Promise.reject(error);
  }
);

export default api;