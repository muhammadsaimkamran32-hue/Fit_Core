import { get, post } from './apiClient';

export const getSummary = () => get('/admin/notifications/summary');
export const getAudience = (audience) => get('/admin/notifications/audience', { audience });
export const listAnnouncements = (params) => get('/admin/notifications', params);
export const sendAnnouncement = (body) => post('/admin/notifications', body);