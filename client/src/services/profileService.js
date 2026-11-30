import { get, put, post, del } from './apiClient';

export const getProfile = () => get('/profile');
export const updateProfile = (body) => put('/profile', body);
export const uploadAvatar = (file) => {
  const fd = new FormData();
  fd.append('avatar', file);
  return post('/profile/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const removeAvatar = () => del('/profile/avatar');