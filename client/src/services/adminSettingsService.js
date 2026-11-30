import { get, put, post } from './apiClient';

export const getSettings = () => get('/admin/settings');
export const saveSettings = (body) => put('/admin/settings', body);
export const resetSettings = (body) => post('/admin/settings/reset', body);
export const getSystemStatus = () => get('/admin/settings/status');