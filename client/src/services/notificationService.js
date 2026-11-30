import { get, put, post, patch, del } from './apiClient';

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));

export const getGroups = () => get('/notifications/groups');
export const listNotifications = (params) => get('/notifications', clean(params));
export const setRead = (id, read) => patch(`/notifications/${id}/read`, { read });
export const readAll = (group) => post('/notifications/read-all', group ? { group } : {});
export const removeNotification = (id) => del(`/notifications/${id}`);
export const clearNotifications = (group, scope) => del(`/notifications?${new URLSearchParams(clean({ group, scope }))}`);
export const getSettings = () => get('/notifications/settings');
export const saveSettings = (body) => put('/notifications/settings', body);