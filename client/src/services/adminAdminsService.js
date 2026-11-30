import { get, post, put, patch, del } from './apiClient';

// Owner only
export const listAdmins = (params) => get('/admin/admins', params);
export const getAdminMeta = () => get('/admin/admins/permissions');
export const getAdmin = (id) => get(`/admin/admins/${id}`);
export const inviteAdmin = (body) => post('/admin/admins/invite', body);
export const updateAdmin = (id, body) => put(`/admin/admins/${id}`, body);
export const setAdminStatus = (id, body) => patch(`/admin/admins/${id}/status`, body);
export const resendInvite = (id) => post(`/admin/admins/${id}/resend-invite`);
export const cancelInvite = (id) => del(`/admin/admins/${id}/invite`);

// Public (invite link se, login se pehle)
export const getInvite = (token) => get(`/admin/invite/${encodeURIComponent(token)}`);
export const acceptInvite = (body) => post('/admin/invite/accept', body);