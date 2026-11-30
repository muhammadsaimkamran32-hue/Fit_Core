import { get, put, post, del } from './apiClient';

export const getAccount = () => get('/admin/account');
export const updateProfile = (body) => put('/admin/account/profile', body);
export const uploadAvatar = (file) => {
  const fd = new FormData();
  fd.append('avatar', file);
  return post('/admin/account/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const removeAvatar = () => del('/admin/account/avatar');
export const changePassword = (body) => put('/admin/account/password', body);
export const signOutEverywhere = () => post('/admin/account/sign-out-everywhere');