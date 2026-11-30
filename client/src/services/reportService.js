import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getReportSummary = ({ from, to }) => get('/reports/summary', { from, to, tz: TIMEZONE });
// Direct download (cookie same-origin, isliye link hi kaafi hai)
export const reportUrl = (type, format, { from, to }) => `/api/reports/export?${new URLSearchParams({ type, format, from, to, tz: TIMEZONE })}`;