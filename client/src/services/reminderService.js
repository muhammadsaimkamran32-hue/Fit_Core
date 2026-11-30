import { get, post, put, patch, del } from './apiClient';

export const listReminders = () => get('/reminders');
export const createReminder = (body) => post('/reminders', body);
export const updateReminder = (id, body) => put(`/reminders/${id}`, body);
export const toggleReminder = (id, enabled) => patch(`/reminders/${id}/toggle`, { enabled });
export const testReminder = (id) => post(`/reminders/${id}/test`);
export const deleteReminder = (id) => del(`/reminders/${id}`);