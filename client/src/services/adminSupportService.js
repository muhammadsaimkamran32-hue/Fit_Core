import { get, post, patch } from './apiClient';

export const getSummary = () => get('/admin/support/summary');
export const listTickets = (params) => get('/admin/support/tickets', params);
export const getTicket = (id) => get(`/admin/support/tickets/${id}`);
export const replyTicket = (id, body) => post(`/admin/support/tickets/${id}/reply`, body);
export const updateTicket = (id, body) => patch(`/admin/support/tickets/${id}`, body);
export const listMessages = (params) => get('/admin/support/messages', params);
export const setMessageStatus = (id, status, resolutionNote) => patch(`/admin/support/messages/${id}`, { status, resolutionNote });
export const replyMessage = (id, body) => post(`/admin/support/messages/${id}/reply`, { body });