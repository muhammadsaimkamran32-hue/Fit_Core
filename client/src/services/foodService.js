import { get, post } from './apiClient';
import { TIMEZONE } from '../config/env';

// Ek hi food search/save: AI Coach, Add Meal, Nutrition page sab yahi use kar sakte hain
// source: 'all' | 'database' | 'online'
export const searchFoods = (q, source = 'all') => get(`/foods/search?q=${encodeURIComponent(q)}&source=${source}`);
export const logFood = (body) => post('/foods/log', { ...body, tz: TIMEZONE });
export const logMeals = (body) => post('/foods/log-batch', { ...body, tz: TIMEZONE });