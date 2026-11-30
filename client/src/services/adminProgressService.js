import { get } from './apiClient';

export const getProgressSummary = (months) => get('/admin/progress/summary', { months });