import { get, post, del } from './apiClient';

export const listGoals = () => get('/goals');
export const createGoal = (body) => post('/goals', body);
export const deleteGoal = (id) => del(`/goals/${id}`);