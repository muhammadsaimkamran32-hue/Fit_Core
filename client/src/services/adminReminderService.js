import { get, put, post } from './apiClient';
import { TIMEZONE } from '../config/env';

export const listRules = () => get('/admin/reminders/rules');
export const saveRule = (key, body) => put(`/admin/reminders/rules/${key}`, { ...body, tz: TIMEZONE });
export const previewRule = (key) => get(`/admin/reminders/rules/${key}/preview`);
export const runRule = (key) => post(`/admin/reminders/rules/${key}/run`);