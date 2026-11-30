import { get } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getAiActivity = () => get('/admin/ai-activity', { tz: TIMEZONE });