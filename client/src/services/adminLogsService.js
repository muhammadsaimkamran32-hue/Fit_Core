import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const listLogs = (params) => get('/admin/activity', { ...params, tz: TIMEZONE });
export const getFilters = () => get('/admin/activity/filters');
export const exportUrl = (params) => `/api/admin/activity/export?${new URLSearchParams(Object.entries({ ...params, tz: TIMEZONE }).filter(([, v]) => v)).toString()}`;