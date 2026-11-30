import { get, post, put, patch, del } from './apiClient';

export const getMeta = () => get('/workouts/meta');
export const searchExercises = (search) => get('/workouts/exercises', { search });

export const listRoutines = () => get('/workouts/routines');
export const getRoutine = (id) => get(`/workouts/routines/${id}`);
export const createRoutine = (body) => post('/workouts/routines', body);
export const updateRoutine = (id, body) => put(`/workouts/routines/${id}`, body);
export const deleteRoutine = (id) => del(`/workouts/routines/${id}`);
export const adoptPlan = (planId) => post(`/workouts/routines/from-plan/${planId}`);

export const listSessions = (params) => get('/workouts/sessions', params);
export const sessionSummary = () => get('/workouts/sessions/summary');
export const createSession = (body) => post('/workouts/sessions', body);
export const completeSession = (id) => patch(`/workouts/sessions/${id}/complete`);
export const deleteSession = (id) => del(`/workouts/sessions/${id}`);