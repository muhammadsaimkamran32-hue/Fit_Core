import { get, post, del } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getHistory = () => get('/coach/history');
// AI tools chalate hain => thoda zyada waqt (60s)
export const sendMessage = (text) => post('/coach/message', { text, tz: TIMEZONE }, { timeout: 60000 });
export const undoAction = (messageId, actionId) => post('/coach/undo', { messageId, actionId, tz: TIMEZONE });
export const undoSave = (body) => post('/coach/undo-save', body);
export const saveWorkout = (body) => post('/coach/workout/save', { ...body, tz: TIMEZONE });
export const getDay = (date) => get(`/coach/day?date=${encodeURIComponent(date)}&tz=${encodeURIComponent(TIMEZONE)}`);
export const clearHistory = () => del('/coach/history');