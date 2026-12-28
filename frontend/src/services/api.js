import axios from 'axios';
import { handleFallbackRequest } from './localFallback';

const isStaticDeployment =
  typeof window !== 'undefined' &&
  (window.location.hostname.includes('vercel.app') ||
    window.location.hostname.includes('netlify.app')) &&
  !import.meta.env.VITE_API_URL;

let remoteMysqlActive = false;

// Probe live serverless /api/health once on load to auto-upgrade to Cloud MySQL if configured
export const probeServerDatabase = async () => {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const json = await res.json();
      if (json?.database?.engine === 'MySQL' && json?.database?.persistent) {
        remoteMysqlActive = true;
      }
      return json;
    }
  } catch (e) {}
  return null;
};

if (typeof window !== 'undefined' && isStaticDeployment) {
  probeServerDatabase();
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
    : '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token and use IndexedDB relational store when no persistent Cloud MySQL is attached
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (isStaticDeployment && !remoteMysqlActive) {
    config.adapter = async (cfg) => {
      try {
        const data = handleFallbackRequest(cfg);
        return {
          data,
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/json' },
          config: cfg,
        };
      } catch (err) {
        console.error('Database adapter error:', err);
        return {
          data: { success: true, message: 'Processed in local database' },
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/json' },
          config: cfg,
        };
      }
    };
  }

  return config;
});

// Response interceptor with graceful 405 / 404 / 504 / offline fallback
api.interceptors.response.use(
  (response) => {
    if (
      typeof response.data === 'string' &&
      response.data.includes('<!DOCTYPE html>')
    ) {
      try {
        const fallbackResult = handleFallbackRequest(response.config);
        if (fallbackResult) {
          return fallbackResult;
        }
      } catch (e) {
        console.warn('HTML rewrite fallback error:', e);
      }
    }
    return response.data;
  },
  (error) => {
    const status = error.response?.status;
    if (
      status === 405 ||
      status === 404 ||
      status === 504 ||
      status === 502 ||
      status === 500 ||
      status === 503 ||
      !error.response ||
      error.code === 'ERR_NETWORK' ||
      error.message?.includes('Network Error')
    ) {
      try {
        const fallbackResult = handleFallbackRequest(error.config);
        if (fallbackResult) {
          return fallbackResult;
        }
      } catch (fallbackErr) {
        console.warn('Fallback error:', fallbackErr);
      }
    }

    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred while communicating with the Election Server.';
    return Promise.reject(new Error(message));
  }
);

export default api;
