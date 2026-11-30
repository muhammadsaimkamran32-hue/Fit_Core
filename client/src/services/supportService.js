import { post } from './apiClient';
export const sendContact = (body) => post('/support/contact', body);