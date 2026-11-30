import { get } from './apiClient';

export const search = (params) => get('/search', Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null)));