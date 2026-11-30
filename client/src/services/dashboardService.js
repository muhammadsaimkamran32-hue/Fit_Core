import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getDashboard = () => get('/dashboard/summary', { tz: TIMEZONE });