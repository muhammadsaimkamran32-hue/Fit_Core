import { get } from './apiClient';

export const getPublicSettings = () => get('/public/settings');