import { get, put, patch, del } from './apiClient';

export const listUsers = (params) => get('/admin/users', params);
export const getUser = (id) => get(`/admin/users/${id}`);
export const changeStatus = (id, body) => patch(`/admin/users/${id}/status`, body);
export const updateUser = (id, body) => put(`/admin/users/${id}`, body);
export const removeUserPhoto = (id) => del(`/admin/users/${id}/photo`);
// CSV direct browser download (cookie same-origin, isliye link hi kaafi hai)
export const exportUrl = (params) => `/api/admin/users/export?${new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()}`;