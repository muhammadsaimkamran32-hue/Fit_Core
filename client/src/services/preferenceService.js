import { get, put } from './apiClient';

export const getPrivacy = () => get('/preferences/privacy');
export const setPrivacy = (publicProfile) => put('/preferences/privacy', { publicProfile });
export const changePassword = (body) => put('/preferences/password', body);
export const getDisplay = () => get('/preferences/display');
export const setDisplay = (patch) => put('/preferences/display', patch);