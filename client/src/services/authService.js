import { get, post } from './apiClient';

export const register = (formData) => post('/auth/register', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const login = (body) => post('/auth/login', body);
export const logout = () => post('/auth/logout');
export const me = () => get('/auth/me');
export const usernameAvailable = (username) => get('/auth/username-available', { username });
export const forgotPassword = (email) => post('/auth/forgot-password', { email });
export const resetPassword = (body) => post('/auth/reset-password', body);