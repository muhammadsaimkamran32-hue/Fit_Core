import axios from 'axios';

const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 20000 });

// Har error ko ek simple Error me convert: { message, status, code, errors:{field:msg} }
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const res = err.response;
    const e = new Error(
      res?.data?.message ||
        (err.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : 'Cannot reach the server. Make sure the backend is running.')
    );
    e.status = res?.status;
    e.code = res?.data?.code;
    e.errors = res?.data?.errors || {};
    if (res?.status === 503 && res?.data?.code === 'MAINTENANCE') window.dispatchEvent(new CustomEvent('app:maintenance'));
    const url = String(err.config?.url || '');
    if (res?.status === 401 && !url.includes('/login')) {
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: { area: url.startsWith('/admin') ? 'admin' : 'user' } }));
    }
    return Promise.reject(e);
  }
);

export const get = (url, params) => api.get(url, { params }).then((r) => r.data.data);
export const post = (url, body, config) => api.post(url, body, config).then((r) => r.data.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data.data);
export const patch = (url, body) => api.patch(url, body).then((r) => r.data.data);
export const del = (url, config) => api.delete(url, config).then((r) => r.data.data);
export default api;