import { get, post, del } from './apiClient';

export const getSummary = (range) => get('/progress/summary', { range });
export const listRecords = (params) => get('/progress/records', params);
export const addRecord = (body) => post('/progress/records', body);
export const deleteRecord = (id) => del(`/progress/records/${id}`);
export const getPrs = () => get('/progress/prs');
export const addPr = (body) => post('/progress/prs', body);
export const deletePr = (id) => del(`/progress/prs/${id}`); 