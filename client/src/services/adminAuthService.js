import { get, post } from './apiClient';

export const login = (body) => post('/admin/auth/login', body); // step 1: password -> OTP email (session abhi nahi)
export const verifyOtp = (body) => post('/admin/auth/verify-otp', body); // step 2: code -> session
export const resendOtp = (body) => post('/admin/auth/resend-otp', body);
export const logout = () => post('/admin/auth/logout');
export const me = () => get('/admin/auth/me');