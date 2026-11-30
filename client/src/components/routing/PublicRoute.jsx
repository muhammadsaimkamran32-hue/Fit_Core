import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import LoadingState from '../ui/LoadingState';

// Login/Register: already logged-in user ko dashboard bhej do
export default function PublicRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState full />;
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}