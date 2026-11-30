import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getSummary = () => get('/admin/dashboard/summary', { tz: TIMEZONE });