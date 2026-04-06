// src/services/voteApi.js
import axios from 'axios';

const voteApi = axios.create({
  baseURL: 'http://localhost:5000/api',  // or your real backend URL
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Optional: add response interceptor to handle common errors (like 401 → redirect to login)
voteApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Optional: redirect to login if token/session expired
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default voteApi;