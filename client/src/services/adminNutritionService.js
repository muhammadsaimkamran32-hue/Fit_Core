import { get, post, put, patch } from './apiClient';

export const getSummary = () => get('/admin/nutrition/summary');

export const listCategories = () => get('/admin/nutrition/categories');
export const createCategory = (body) => post('/admin/nutrition/categories', body);
export const updateCategory = (id, body) => put(`/admin/nutrition/categories/${id}`, body);

export const listFoods = (params) => get('/admin/nutrition/foods', params);
export const getFood = (id) => get(`/admin/nutrition/foods/${id}`);
export const createFood = (body) => post('/admin/nutrition/foods', body);
export const updateFood = (id, body) => put(`/admin/nutrition/foods/${id}`, body);
export const setFoodStatus = (id, active) => patch(`/admin/nutrition/foods/${id}/status`, { active });