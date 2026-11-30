import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getAnalytics = (range) => get('/analytics', { range, tz: TIMEZONE });