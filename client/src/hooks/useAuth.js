import { useContext } from 'react';
import { AuthContext, AdminAuthContext } from '../context/AuthContext';

export const useAuth = () => useContext(AuthContext);
export const useAdminAuth = () => useContext(AdminAuthContext);