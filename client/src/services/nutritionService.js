import { get, put, post, del } from './apiClient';
import { TIMEZONE } from '../config/env';

export const getDay = (day) => get('/nutrition/day', { day, tz: TIMEZONE });
export const getTrend = () => get('/nutrition/trend', { tz: TIMEZONE });
export const getRecent = () => get('/nutrition/recent');
export const searchFoods = (search) => get('/nutrition/foods', { search });
export const addEntry = (body) => post('/nutrition/entries', { ...body, tz: TIMEZONE });
export const repeatEntry = (id, body) => post(`/nutrition/entries/${id}/repeat`, { ...body, tz: TIMEZONE });
export const copyDay = (fromDay, toDay) => post('/nutrition/entries/copy-day', { fromDay, toDay, tz: TIMEZONE });
export const deleteEntry = (id) => del(`/nutrition/entries/${id}`);
export const setWater = (day, glasses) => put('/nutrition/water', { day, glasses });
export const getTargets = () => get('/nutrition/targets');
export const updateTargets = (body) => put('/nutrition/targets', body);