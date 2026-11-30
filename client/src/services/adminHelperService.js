import { get, post, del } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getHistory = () => get('/admin/helper/history');
// AI tools chalate hain => thoda zyada waqt (60s)
export const sendMessage = (text) => post('/admin/helper/message', { text, tz: TIMEZONE }, { timeout: 60000 });
// Card ke buttons: AI ke baghair seedha tool (tez aur quota nahi lagta)
export const quickAction = (tool, args, label) => post('/admin/helper/quick', { tool, args, label, tz: TIMEZONE }, { timeout: 30000 });
export const decideCard = (messageId, cardId, decision) => post('/admin/helper/confirm', { messageId, cardId, decision, tz: TIMEZONE }, { timeout: 60000 });
export const undoAction = (messageId, actionId) => post('/admin/helper/undo', { messageId, actionId, tz: TIMEZONE });
export const clearHistory = () => del('/admin/helper/history');