// client/src/services/faceService.js
import { del, get, post } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getFaceStatus = () => get('/face/status');
export const createChallenge = (purpose) => post('/face/challenge', { purpose });
export const confirmFacePassword = (password) => post('/face/confirm-password', { password });
// Server frames analyze karta hai, isliye timeout lamba rakha hai
export const enrollFace = (body) => post('/face/enroll', body, { timeout: 90000 });
export const verifyFace = (body) => post('/face/verify', body, { timeout: 90000 });
export const removeFace = (password) => del('/face/remove', { data: { password } });

// BioScan: data sirf face verification ke baad milta hai (server ft_bio cookie check karta hai)
export const getBioSession = () => get('/bioscan/session');
export const getBioToday = () => get('/bioscan/today', { tz: TIMEZONE });
export const endBioSession = () => del('/bioscan/session');