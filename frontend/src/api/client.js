// One Axios instance for the whole app.
//
// - adds "Authorization: Bearer <token>" to every request automatically
// - if the backend answers 401 (token expired, account deactivated), the
//   user is logged out everywhere via an "auth:logout" event
// - unwrap() returns just the useful part of our API response
import axios from 'axios';

export const TOKEN_KEY = 'medicare_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isLoginCall = error.config?.url?.includes('/auth/login');
    if (status === 401 && !isLoginCall && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(
        new CustomEvent('auth:logout', { detail: error.response?.data?.message || 'Session expired' })
      );
    }
    return Promise.reject(error);
  }
);

/**
 * Our API always answers { success, message, data, meta }.
 *   const doctors = unwrap(await api.get('/doctors'));          -> data
 *   const { data, meta } = unwrap(await api.get(...), true);    -> data + meta
 */
export function unwrap(response, withMeta = false) {
  const body = response.data;
  return withMeta ? { data: body.data, meta: body.meta, message: body.message } : body.data;
}

/** Human-readable message from any error (network, validation, server). */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return error?.code === 'ECONNABORTED'
      ? 'The server took too long to respond. Please try again.'
      : 'Cannot reach the server. Is the backend running?';
  }
  return error.response.data?.message || fallback;
}

/** Field errors from a 400 "Validation failed" -> { email: 'Enter a valid email' } */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, e) => {
    if (e.field && !acc[e.field]) acc[e.field] = e.message;
    return acc;
  }, {});
}

export default api;
