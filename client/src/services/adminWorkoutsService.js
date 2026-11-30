import { get, post, put, patch } from './apiClient';

export const getSummary = () => get('/admin/workouts/summary');

export const listCategories = () => get('/admin/workouts/categories');
export const createCategory = (body) => post('/admin/workouts/categories', body);
export const updateCategory = (id, body) => put(`/admin/workouts/categories/${id}`, body);

export const listExercises = (params) => get('/admin/workouts/exercises', params);
export const getExercise = (id) => get(`/admin/workouts/exercises/${id}`);
export const createExercise = (body) => post('/admin/workouts/exercises', body);
export const updateExercise = (id, body) => put(`/admin/workouts/exercises/${id}`, body);
export const setExerciseStatus = (id, active) => patch(`/admin/workouts/exercises/${id}/status`, { active });
export const uploadExerciseImage = (id, file) => {
  const fd = new FormData();
  fd.append('image', file);
  return post(`/admin/workouts/exercises/${id}/image`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};

export const listPlans = (params) => get('/admin/workouts/plans', params);
export const getPlan = (id) => get(`/admin/workouts/plans/${id}`);
export const createPlan = (body) => post('/admin/workouts/plans', body);
export const updatePlan = (id, body) => put(`/admin/workouts/plans/${id}`, body);
export const setPlanStatus = (id, active) => patch(`/admin/workouts/plans/${id}/status`, { active });