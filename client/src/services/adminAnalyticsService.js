import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getAdminAnalytics = ({ from, to }) => get('/admin/analytics', { from, to, tz: TIMEZONE });
// CSV/PDF direct download (cookie same-origin, isliye link hi kaafi hai)
export const exportUrl = (format, { from, to }) => `/api/admin/analytics/export?${new URLSearchParams({ format, from, to, tz: TIMEZONE })}`;