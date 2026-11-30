import { get, post, patch } from './apiClient';

export const listTickets = (params) => get('/tickets', params);
export const getTicket = (id) => get(`/tickets/${id}`);
export const createTicket = (body) => post('/tickets', body);
export const replyTicket = (id, body) => post(`/tickets/${id}/messages`, { body });
export const setTicketStatus = (id, status) => patch(`/tickets/${id}/status`, { status });