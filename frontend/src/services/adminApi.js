// src/services/adminApi.js
import axios from 'axios';

const adminApi = axios.create({
  baseURL: 'http://localhost:5000/api/admin',   // ← ONLY here, once
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

export default adminApi;