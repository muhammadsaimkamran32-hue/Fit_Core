import { post } from './apiClient';

// Temporary AI result (DB mein kuch save nahi hota)
export const analyzeFood = (image) => post('/ai/food/analyze', { image }, { timeout: 75000 });
// User ke confirm karne ke baad hi record banta hai
export const confirmFood = (body) => post('/ai/food/confirm', body);
export const confirmWorkout = (body) => post('/ai/workout/confirm', body);